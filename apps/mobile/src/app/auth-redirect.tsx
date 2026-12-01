import { Redirect } from "expo-router";

// Google sign-in returns here. The auth session reads the tokens from the URL,
// so if the OS also opens this route there is nothing to do but move on.
export default function AuthRedirect() {
  return <Redirect href="/" />;
}
