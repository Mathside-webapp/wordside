import "./config.js";
import { createClient } from "./vendor/supabase.js";

// Read the settings as a pair so two different projects can never be mixed.
const envUrl = import.meta.env?.VITE_SUPABASE_URL?.trim();
const envKey = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
const config = window.WORDSIDE_CONFIG;
const [url, key] = envUrl || envKey
  ? [envUrl, envKey]
  : [config.SUPABASE_URL?.trim(), config.SUPABASE_PUBLISHABLE_KEY?.trim()];

const valid =
  /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url) &&
  /^sb_publishable_[\w-]+$/.test(key);
export const api = valid ? createClient(url,key,window.wordsideAndroid?{auth:{flowType:"pkce",detectSessionInUrl:false}}:undefined) : null;
export const demo =
  !url && !key && (import.meta.env?.DEV || import.meta.env?.MODE === "demo");
