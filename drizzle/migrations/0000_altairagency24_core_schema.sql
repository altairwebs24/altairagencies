CREATE TYPE public.app_role AS ENUM ('admin', 'partner');

CREATE TABLE public.user_roles (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  payout_method text NOT NULL CHECK (payout_method IN ('Bank transfer', 'Cash send', 'E-wallet')),
  channel text NOT NULL,
  code text UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.partners TO authenticated;
GRANT ALL ON public.partners TO service_role;
ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
CREATE INDEX partners_created_at_idx ON public.partners (created_at DESC);

CREATE TABLE public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  business_type text,
  message text NOT NULL,
  ref_code text,
  ref_captured_at timestamptz,
  partner_id uuid REFERENCES public.partners(id),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'converted', 'lost')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE, DELETE ON public.leads TO authenticated;
GRANT ALL ON public.leads TO service_role;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
CREATE INDEX leads_partner_created_idx ON public.leads (partner_id, created_at DESC);
CREATE INDEX leads_created_at_idx ON public.leads (created_at DESC);

CREATE TABLE public.conversions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id),
  lead_id uuid NOT NULL UNIQUE REFERENCES public.leads(id),
  amount_zar integer NOT NULL CHECK (amount_zar >= 0),
  seq integer NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'reversed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.conversions TO authenticated;
GRANT ALL ON public.conversions TO service_role;
ALTER TABLE public.conversions ENABLE ROW LEVEL SECURITY;
CREATE INDEX conversions_partner_created_idx ON public.conversions (partner_id, created_at DESC);

CREATE TABLE public.projects (
  id text PRIMARY KEY,
  name text NOT NULL,
  url text NOT NULL,
  thumb_key text,
  sort_order integer NOT NULL,
  visible boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects TO authenticated;
GRANT ALL ON public.projects TO service_role;
GRANT SELECT ON public.projects TO anon;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
CREATE INDEX projects_sort_order_idx ON public.projects (sort_order ASC);

CREATE TABLE public.settings (
  key text PRIMARY KEY,
  value text NOT NULL
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.settings TO authenticated;
GRANT ALL ON public.settings TO service_role;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.attempts (
  key text NOT NULL,
  ts timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.attempts TO service_role;
ALTER TABLE public.attempts ENABLE ROW LEVEL SECURITY;
CREATE INDEX attempts_key_ts_idx ON public.attempts (key, ts DESC);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_valid_referral_code(p_code text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN p_code IS NULL OR btrim(p_code) !~ '^[A-Za-z0-9]{4,16}$' THEN false
    ELSE EXISTS (
      SELECT 1 FROM public.partners
      WHERE code = upper(btrim(p_code)) AND status = 'approved'
    )
  END;
$$;
REVOKE EXECUTE ON FUNCTION public.is_valid_referral_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_valid_referral_code(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mask_lead_name(p_name text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  WITH names AS (
    SELECT regexp_split_to_array(btrim(coalesce(p_name, '')), '\s+') AS parts
  )
  SELECT CASE
    WHEN cardinality(parts) > 1 THEN parts[1] || ' ' || left(parts[cardinality(parts)], 1) || '.'
    ELSE coalesce(parts[1], '')
  END
  FROM names;
$$;
REVOKE EXECUTE ON FUNCTION public.mask_lead_name(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mask_lead_name(text) TO service_role;

CREATE OR REPLACE FUNCTION public.partner_dashboard()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_partner public.partners%ROWTYPE;
  v_price integer;
  v_leads integer;
  v_converted integer;
  v_pending integer;
  v_earned integer;
  v_rows jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'partner'::public.app_role)
     OR public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Partner access required';
  END IF;

  SELECT * INTO v_partner
  FROM public.partners
  WHERE user_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Partner account not found';
  END IF;

  IF v_partner.status <> 'approved' THEN
    RETURN jsonb_build_object(
      'partner', jsonb_build_object('name', v_partner.name, 'status', v_partner.status)
    );
  END IF;

  SELECT value::integer INTO v_price
  FROM public.settings
  WHERE key = 'partner_price_zar';

  WITH recent AS (
    SELECT l.id, l.name, l.created_at, l.status, c.amount_zar
    FROM public.leads AS l
    LEFT JOIN public.conversions AS c
      ON c.lead_id = l.id AND c.status = 'active'
    WHERE l.partner_id = v_partner.id
    ORDER BY l.created_at DESC
    LIMIT 200
  ), totals AS (
    SELECT count(*)::integer AS lead_count,
      count(*) FILTER (WHERE amount_zar IS NOT NULL)::integer AS converted_count,
      count(*) FILTER (WHERE amount_zar IS NULL AND status <> 'lost')::integer AS pending_count,
      coalesce(sum(amount_zar), 0)::integer AS earned_total
    FROM recent
  ), rows AS (
    SELECT coalesce(jsonb_agg(
      jsonb_build_object(
        'client', public.mask_lead_name(name),
        'date', created_at,
        'status', status,
        'commission', amount_zar
      ) ORDER BY created_at DESC
    ), '[]'::jsonb) AS items
    FROM recent
  )
  SELECT totals.lead_count, totals.converted_count, totals.pending_count,
    totals.earned_total, rows.items
  INTO v_leads, v_converted, v_pending, v_earned, v_rows
  FROM totals CROSS JOIN rows;

  RETURN jsonb_build_object(
    'partner', jsonb_build_object('name', v_partner.name, 'status', v_partner.status, 'code', v_partner.code),
    'price_zar', v_price,
    'stats', jsonb_build_object(
      'leads', v_leads,
      'converted', v_converted,
      'pending', v_pending,
      'earned', v_earned
    ),
    'leads', v_rows
  );
END;
$$;
REVOKE EXECUTE ON FUNCTION public.partner_dashboard() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.partner_dashboard() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.register_partner(
  p_name text,
  p_phone text,
  p_payout_method text,
  p_channel text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_email text;
  v_id uuid;
BEGIN
  IF v_user_id IS NULL OR NOT public.has_role(v_user_id, 'partner'::public.app_role)
     OR public.has_role(v_user_id, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Partner sign-in required';
  END IF;
  IF p_name IS NULL OR length(btrim(p_name)) NOT BETWEEN 2 AND 80
     OR p_phone IS NULL OR p_phone !~ '^\+?[0-9\s()-]{7,20}$'
     OR p_payout_method NOT IN ('Bank transfer', 'Cash send', 'E-wallet')
     OR p_channel IS NULL OR length(btrim(p_channel)) NOT BETWEEN 2 AND 80 THEN
    RAISE EXCEPTION 'Please check your application details';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_user_id;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Email account not found';
  END IF;

  SELECT id INTO v_id FROM public.partners WHERE user_id = v_user_id;
  IF v_id IS NOT NULL THEN
    RAISE EXCEPTION 'An application already exists for this account';
  END IF;

  INSERT INTO public.partners (user_id, name, email, phone, payout_method, channel, status)
  VALUES (v_user_id, btrim(p_name), lower(btrim(v_email)), btrim(p_phone), p_payout_method, btrim(p_channel), 'pending')
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.register_partner(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_partner(text, text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.record_lead_deposit(p_lead_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_partner_id uuid;
  v_lead_status text;
  v_active_count integer;
  v_conversion_id uuid := gen_random_uuid();
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;

  SELECT partner_id, status INTO v_partner_id, v_lead_status
  FROM public.leads
  WHERE id = p_lead_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Enquiry not found';
  END IF;
  IF v_partner_id IS NULL THEN
    RAISE EXCEPTION 'This enquiry has no partner, so there is no commission';
  END IF;
  IF v_lead_status = 'converted' THEN
    RAISE EXCEPTION 'A conversion is already recorded for this enquiry';
  END IF;

  PERFORM 1 FROM public.partners WHERE id = v_partner_id FOR UPDATE;
  SELECT count(*)::integer INTO v_active_count
  FROM public.conversions
  WHERE partner_id = v_partner_id AND status = 'active';

  INSERT INTO public.conversions (id, partner_id, lead_id, amount_zar, seq, status)
  VALUES (
    v_conversion_id,
    v_partner_id,
    p_lead_id,
    CASE WHEN v_active_count < 5 THEN 50 ELSE 100 END,
    v_active_count + 1,
    'active'
  );
  UPDATE public.leads SET status = 'converted' WHERE id = p_lead_id;
  RETURN v_conversion_id;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'A conversion is already recorded for this enquiry';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.record_lead_deposit(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_lead_deposit(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.reverse_conversion(p_conversion_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_lead_id uuid;
  v_status text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;

  SELECT lead_id, status INTO v_lead_id, v_status
  FROM public.conversions
  WHERE id = p_conversion_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conversion not found';
  END IF;
  IF v_status <> 'active' THEN
    RAISE EXCEPTION 'This conversion has already been reversed';
  END IF;

  UPDATE public.conversions SET status = 'reversed' WHERE id = p_conversion_id;
  UPDATE public.leads SET status = 'contacted' WHERE id = v_lead_id;
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.reverse_conversion(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reverse_conversion(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.reorder_projects(p_ids text[])
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;
  IF p_ids IS NULL OR cardinality(p_ids) > 200 THEN
    RAISE EXCEPTION 'Invalid project order';
  END IF;

  UPDATE public.projects AS p
  SET sort_order = ordered.ordinality::integer
  FROM unnest(p_ids) WITH ORDINALITY AS ordered(id, ordinality)
  WHERE p.id = ordered.id;
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.reorder_projects(text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_projects(text[]) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_quote(
  p_name text,
  p_email text,
  p_phone text,
  p_business_type text,
  p_message text,
  p_ref_code text,
  p_ref_captured_at timestamptz,
  p_website text,
  p_rate_key text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_ref_code text;
  v_partner_id uuid;
  v_attempt_count integer;
BEGIN
  IF coalesce(p_website, '') <> '' THEN
    RETURN true;
  END IF;
  IF p_name IS NULL OR length(btrim(p_name)) NOT BETWEEN 2 AND 80
     OR v_email !~ '^[^[:space:]@]{1,64}@[^[:space:]@]{1,255}\.[^[:space:]@]{2,}$'
     OR p_phone IS NULL OR p_phone !~ '^\+?[0-9\s()-]{7,20}$'
     OR p_message IS NULL OR length(btrim(p_message)) NOT BETWEEN 5 AND 2000
     OR (coalesce(p_business_type, '') <> '' AND length(btrim(p_business_type)) NOT BETWEEN 1 AND 80)
     OR p_rate_key IS NULL OR btrim(p_rate_key) = '' THEN
    RAISE EXCEPTION 'Please check your details and try again';
  END IF;

  SELECT count(*)::integer INTO v_attempt_count
  FROM public.attempts
  WHERE key = p_rate_key AND ts > now() - interval '1 hour';
  IF v_attempt_count >= 5 THEN
    RAISE EXCEPTION 'Too many requests. Please try again later';
  END IF;
  INSERT INTO public.attempts (key, ts) VALUES (p_rate_key, now());

  IF coalesce(btrim(p_ref_code), '') ~ '^[A-Za-z0-9]{4,16}$' THEN
    v_ref_code := upper(btrim(p_ref_code));
    SELECT id INTO v_partner_id
    FROM public.partners
    WHERE code = v_ref_code AND status = 'approved';
  END IF;

  INSERT INTO public.leads (name, email, phone, business_type, message, ref_code, ref_captured_at, partner_id, status)
  VALUES (
    btrim(p_name), v_email, btrim(p_phone), nullif(btrim(coalesce(p_business_type, '')), ''),
    btrim(p_message), v_ref_code, p_ref_captured_at, v_partner_id, 'new'
  );
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.submit_quote(text, text, text, text, text, text, timestamptz, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_quote(text, text, text, text, text, text, timestamptz, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.handle_auth_user_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_email text := lower(btrim(coalesce(NEW.email, '')));
  v_name text := btrim(coalesce(NEW.raw_user_meta_data ->> 'name', ''));
  v_phone text := btrim(coalesce(NEW.raw_user_meta_data ->> 'phone', ''));
  v_payout text := coalesce(NEW.raw_user_meta_data ->> 'payout_method', '');
  v_channel text := btrim(coalesce(NEW.raw_user_meta_data ->> 'channel', ''));
BEGIN
  IF v_email = 'altairwebs24@gmail.com' THEN
    IF NEW.email_confirmed_at IS NOT NULL THEN
      INSERT INTO public.user_roles (user_id, role)
      VALUES (NEW.id, 'admin'::public.app_role)
      ON CONFLICT (user_id, role) DO NOTHING;
      DELETE FROM public.user_roles
      WHERE user_id = NEW.id AND role = 'partner'::public.app_role;
    END IF;
    RETURN NEW;
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'partner'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  IF length(v_name) BETWEEN 2 AND 80
     AND v_email ~ '^[^[:space:]@]{1,64}@[^[:space:]@]{1,255}\.[^[:space:]@]{2,}$'
     AND v_phone ~ '^\+?[0-9\s()-]{7,20}$'
     AND v_payout IN ('Bank transfer', 'Cash send', 'E-wallet')
     AND length(v_channel) BETWEEN 2 AND 80 THEN
    INSERT INTO public.partners (user_id, name, email, phone, payout_method, channel, status)
    VALUES (NEW.id, v_name, v_email, v_phone, v_payout, v_channel, 'pending')
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_auth_user_change() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_change
AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user_change();

CREATE OR REPLACE FUNCTION public.set_storage_admin_policies()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.set_storage_admin_policies() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS on_auth_user_change ON auth.users;
CREATE TRIGGER on_auth_user_change
AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user_change();

CREATE POLICY user_roles_read_self_or_admin ON public.user_roles
FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE POLICY partners_read_owner_or_admin ON public.partners
FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY partners_admin_insert ON public.partners
FOR INSERT TO authenticated
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY partners_admin_update ON public.partners
FOR UPDATE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY partners_admin_delete ON public.partners
FOR DELETE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE POLICY leads_admin_read ON public.leads
FOR SELECT TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY leads_admin_update ON public.leads
FOR UPDATE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY leads_admin_delete ON public.leads
FOR DELETE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE POLICY conversions_read_owner_or_admin ON public.conversions
FOR SELECT TO authenticated
USING (
  partner_id IN (SELECT id FROM public.partners WHERE user_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);

CREATE POLICY projects_public_read_visible ON public.projects
FOR SELECT TO anon
USING (visible = true);
CREATE POLICY projects_authenticated_read_visible_or_admin ON public.projects
FOR SELECT TO authenticated
USING (visible = true OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY projects_admin_insert ON public.projects
FOR INSERT TO authenticated
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY projects_admin_update ON public.projects
FOR UPDATE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY projects_admin_delete ON public.projects
FOR DELETE TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE POLICY settings_admin_access ON public.settings
FOR ALL TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

INSERT INTO public.settings (key, value) VALUES ('partner_price_zar', '1700');

INSERT INTO public.projects (id, name, url, sort_order, visible, created_at) VALUES
 ('p01', 'LSJ & Companies', 'https://lsjandcomoanies.altairwebs24.workers.dev/', 1, true, to_timestamp(1765000000001 / 1000.0)),
 ('p02', 'Nthumeni Architecture', 'https://nthumeni-architecture-showcase-545e9666.altairwebs24.workers.dev/', 2, true, to_timestamp(1765000000002 / 1000.0)),
 ('p03', 'Mangueze Reimagined', 'https://mangueze-reimagined.altairwebs24.workers.dev/', 3, true, to_timestamp(1765000000003 / 1000.0)),
 ('p04', 'Connect Shine', 'https://connect-shine.altairwebs24.workers.dev/', 4, true, to_timestamp(1765000000004 / 1000.0)),
 ('p05', 'Hotboxx', 'https://hotboxx.co.za', 5, true, to_timestamp(1765000000005 / 1000.0)),
 ('p06', 'Urbanfield', 'https://urbanfield.altairwebs24.workers.dev', 6, true, to_timestamp(1765000000006 / 1000.0)),
 ('p07', 'Mahamba Kitchen Projects', 'https://mahamba-kitchen-projects.altairwebs24.workers.dev/', 7, true, to_timestamp(1765000000007 / 1000.0)),
 ('p08', 'Flipaholics', 'https://flipaholics.co.za', 8, true, to_timestamp(1765000000008 / 1000.0)),
 ('p09', 'Rofika Quality Kitchens', 'https://rofikaqualitykitchens.co.za', 9, true, to_timestamp(1765000000009 / 1000.0)),
 ('p10', 'Afrimce', 'https://afrimce.co.za', 10, true, to_timestamp(1765000000010 / 1000.0)),
 ('p11', 'Rivoningo Luxury Interiors', 'https://rivoningo-luxury-interiors.altairwebs24.workers.dev', 11, true, to_timestamp(1765000000011 / 1000.0)),
 ('p12', 'London Civil Engineering', 'https://london-civil-engineering.altairwebs24.workers.dev/', 12, true, to_timestamp(1765000000012 / 1000.0)),
 ('p13', 'Micro Screed Flooring', 'https://micro-screed-flooring.altairwebs24.workers.dev', 13, true, to_timestamp(1765000000013 / 1000.0));

CREATE POLICY portfolio_media_read ON storage.objects
FOR SELECT TO anon, authenticated
USING (bucket_id = 'altairagency24-media');
CREATE POLICY portfolio_media_admin_insert ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'altairagency24-media' AND (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY portfolio_media_admin_update ON storage.objects
FOR UPDATE TO authenticated
USING (bucket_id = 'altairagency24-media' AND (select public.has_role((select auth.uid()), 'admin'::public.app_role)))
WITH CHECK (bucket_id = 'altairagency24-media' AND (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY portfolio_media_admin_delete ON storage.objects
FOR DELETE TO authenticated
USING (bucket_id = 'altairagency24-media' AND (select public.has_role((select auth.uid()), 'admin'::public.app_role)));