import { getSessionUser } from "@/lib/api";
import { SignUpForm } from "@/components/auth-forms";

export const metadata = { title: "Create account" };

export default async function SignUpPage() {
  const user = await getSessionUser();
  return <SignUpForm isGuest={Boolean(user?.is_guest)} />;
}
