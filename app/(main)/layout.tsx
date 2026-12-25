import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getAccounts } from "@/lib/accounts";
import { UserProvider } from "@/contexts/user-context";
import { PublicationProvider } from "@/contexts/publication-context";
import { User } from "@/types/user";
import { getServerSession } from "@/lib/session-server";
import { GithubAuthExpired } from "@/components/github-auth-expired";
import { githubRecovery } from "@/lib/github-auth";
import { SessionKeepAlive } from "@/components/session-keep-alive";
import { hasAdminAccess } from "@/lib/admin";

export default async function Layout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const requestHeaders = await headers();
  const session = await getServerSession();
  const returnTo = requestHeaders.get("x-return-to");
  const signInUrl =
    returnTo && returnTo !== "/sign-in"
      ? `/sign-in?redirect=${encodeURIComponent(returnTo)}`
      : "/sign-in";
  if (!session?.user) return redirect(signInUrl);

  let accounts;
  try {
    accounts = await getAccounts(session.user as User);
  } catch (error) {
    const recovery = githubRecovery(error);
    if (recovery) return <GithubAuthExpired recovery={recovery} />;
    throw error;
  }

  const userWithAccounts = {
    ...session.user,
    isAdmin: hasAdminAccess(session.user as User),
    accounts,
  };
  
	return (
    <UserProvider user={userWithAccounts}>
      <SessionKeepAlive />
      <PublicationProvider userId={userWithAccounts.id}>
        {children}
      </PublicationProvider>
    </UserProvider>
  );
}
