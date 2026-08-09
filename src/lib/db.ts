import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://wqyooornjdzzrhobrwsp.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndxeW9vb3JuamR6enJob2Jyd3NwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDQ1OTg2NzIsImV4cCI6MjA2MDE3NDY3Mn0.z_UbNgyrYeBQFDg5IwVgqIpsU0ze6j3EfYYJz-M3BAM";

export const db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export const TABLE = "watch_tracker";
