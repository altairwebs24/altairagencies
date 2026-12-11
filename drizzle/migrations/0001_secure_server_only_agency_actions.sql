CREATE POLICY attempts_service_role_access ON public.attempts
FOR ALL TO service_role
USING (true)
WITH CHECK (true);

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
  )
  AND (_user_id = auth.uid() OR coalesce(auth.role(), '') = 'service_role');
$$;
REVOKE EXECUTE ON FUNCTION public.is_valid_referral_code(text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_valid_referral_code(text) TO service_role;

REVOKE EXECUTE ON FUNCTION public.partner_dashboard() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.partner_dashboard() TO service_role;
REVOKE EXECUTE ON FUNCTION public.record_lead_deposit(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_lead_deposit(uuid) TO service_role;
REVOKE EXECUTE ON FUNCTION public.reverse_conversion(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_conversion(uuid) TO service_role;
REVOKE EXECUTE ON FUNCTION public.reorder_projects(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reorder_projects(text[]) TO service_role;
REVOKE EXECUTE ON FUNCTION public.register_partner(text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_partner(text, text, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.set_storage_admin_policies()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.partner_dashboard_for_user(p_user_id uuid)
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
  IF p_user_id IS NULL OR NOT public.has_role(p_user_id, 'partner'::public.app_role)
     OR public.has_role(p_user_id, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Partner access required';
  END IF;

  SELECT * INTO v_partner FROM public.partners WHERE user_id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Partner account not found';
  END IF;
  IF v_partner.status <> 'approved' THEN
    RETURN jsonb_build_object('partner', jsonb_build_object('name', v_partner.name, 'status', v_partner.status));
  END IF;

  SELECT value::integer INTO v_price FROM public.settings WHERE key = 'partner_price_zar';
  WITH recent AS (
    SELECT l.id, l.name, l.created_at, l.status, c.amount_zar
    FROM public.leads AS l
    LEFT JOIN public.conversions AS c ON c.lead_id = l.id AND c.status = 'active'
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
    'stats', jsonb_build_object('leads', v_leads, 'converted', v_converted, 'pending', v_pending, 'earned', v_earned),
    'leads', v_rows
  );
END;
$$;
REVOKE EXECUTE ON FUNCTION public.partner_dashboard_for_user(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.partner_dashboard_for_user(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.register_partner_for_user(
  p_user_id uuid,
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
  v_email text;
  v_id uuid;
BEGIN
  IF p_user_id IS NULL OR NOT public.has_role(p_user_id, 'partner'::public.app_role)
     OR public.has_role(p_user_id, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Partner sign-in required';
  END IF;
  IF p_name IS NULL OR length(btrim(p_name)) NOT BETWEEN 2 AND 80
     OR p_phone IS NULL OR p_phone !~ '^\\+?[0-9\\s()-]{7,20}$'
     OR p_payout_method NOT IN ('Bank transfer', 'Cash send', 'E-wallet')
     OR p_channel IS NULL OR length(btrim(p_channel)) NOT BETWEEN 2 AND 80 THEN
    RAISE EXCEPTION 'Please check your application details';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = p_user_id;
  IF v_email IS NULL THEN RAISE EXCEPTION 'Email account not found'; END IF;
  IF EXISTS (SELECT 1 FROM public.partners WHERE user_id = p_user_id) THEN
    RAISE EXCEPTION 'An application already exists for this account';
  END IF;

  INSERT INTO public.partners (user_id, name, email, phone, payout_method, channel, status)
  VALUES (p_user_id, btrim(p_name), lower(btrim(v_email)), btrim(p_phone), p_payout_method, btrim(p_channel), 'pending')
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.register_partner_for_user(uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_partner_for_user(uuid, text, text, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.record_lead_deposit_for_admin(p_lead_id uuid, p_admin_user_id uuid)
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
  IF p_admin_user_id IS NULL OR NOT public.has_role(p_admin_user_id, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;
  SELECT partner_id, status INTO v_partner_id, v_lead_status
  FROM public.leads WHERE id = p_lead_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Enquiry not found'; END IF;
  IF v_partner_id IS NULL THEN RAISE EXCEPTION 'This enquiry has no partner, so there is no commission'; END IF;
  IF v_lead_status = 'converted' THEN RAISE EXCEPTION 'A conversion is already recorded for this enquiry'; END IF;

  PERFORM 1 FROM public.partners WHERE id = v_partner_id FOR UPDATE;
  SELECT count(*)::integer INTO v_active_count
  FROM public.conversions WHERE partner_id = v_partner_id AND status = 'active';
  INSERT INTO public.conversions (id, partner_id, lead_id, amount_zar, seq, status)
  VALUES (v_conversion_id, v_partner_id, p_lead_id,
    CASE WHEN v_active_count < 5 THEN 50 ELSE 100 END, v_active_count + 1, 'active');
  UPDATE public.leads SET status = 'converted' WHERE id = p_lead_id;
  RETURN v_conversion_id;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'A conversion is already recorded for this enquiry';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.record_lead_deposit_for_admin(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_lead_deposit_for_admin(uuid, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.reverse_conversion_for_admin(p_conversion_id uuid, p_admin_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_lead_id uuid;
  v_status text;
BEGIN
  IF p_admin_user_id IS NULL OR NOT public.has_role(p_admin_user_id, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;
  SELECT lead_id, status INTO v_lead_id, v_status
  FROM public.conversions WHERE id = p_conversion_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conversion not found'; END IF;
  IF v_status <> 'active' THEN RAISE EXCEPTION 'This conversion has already been reversed'; END IF;
  UPDATE public.conversions SET status = 'reversed' WHERE id = p_conversion_id;
  UPDATE public.leads SET status = 'contacted' WHERE id = v_lead_id;
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.reverse_conversion_for_admin(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_conversion_for_admin(uuid, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.reorder_projects_for_admin(p_ids text[], p_admin_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_admin_user_id IS NULL OR NOT public.has_role(p_admin_user_id, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;
  IF p_ids IS NULL OR cardinality(p_ids) > 200 THEN RAISE EXCEPTION 'Invalid project order'; END IF;
  UPDATE public.projects AS p
  SET sort_order = ordered.ordinality::integer
  FROM unnest(p_ids) WITH ORDINALITY AS ordered(id, ordinality)
  WHERE p.id = ordered.id;
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.reorder_projects_for_admin(text[], uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reorder_projects_for_admin(text[], uuid) TO service_role;