import { useState, useEffect } from 'react';

export function useAuth() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  // Replace this with your real auth logic later (e.g. Firebase, Supabase, AsyncStorage)
  useEffect(() => {
    // Check if user is logged in
    setIsLoggedIn(false); // default to not logged in
  }, []);

  return { isLoggedIn };
}