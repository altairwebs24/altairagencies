import { supabase } from "@/integrations/supabase/client";

export function getProjectThumbnailUrl(key: string | null): string | null {
  if (!key) return null;
  if (key.startsWith("/") || key.startsWith("https://")) return key;
  return supabase.storage.from("altairagency24-media").getPublicUrl(key).data.publicUrl;
}