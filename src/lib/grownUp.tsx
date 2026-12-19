import { useConvexAuth } from "convex/react";
import { useAuth } from "@workos-inc/authkit-react";

// The signed-in grown-up, if any: Convex has checked their token.
export function useGrownUp() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { user, signIn, signOut } = useAuth();
  return {
    loading: isLoading,
    signedIn: isAuthenticated,
    name: user?.firstName || user?.email?.split("@")[0] || "",
    email: user?.email ?? "",
    picture: user?.profilePictureUrl ?? "",
    signIn: () => void signIn({ state: { returnTo: window.location.pathname } }),
    signOut: () => signOut({ returnTo: window.location.origin }),
  };
}
