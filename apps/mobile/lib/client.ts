import AsyncStorage from "@react-native-async-storage/async-storage";
import { Api, createClient } from "@trip/shared";
const url = process.env.EXPO_PUBLIC_SUPABASE_URL,
  key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const api = new Api(
  url && key
    ? createClient(url, key, {
        auth: {
          storage: AsyncStorage,
          persistSession: true,
          detectSessionInUrl: false,
          autoRefreshToken: true,
        },
      })
    : null,
);
