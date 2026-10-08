import { AppShell } from '@/components/AppShell';

// Every page here depends on the signed-in recruiter, so there is
// nothing to pre-render for instant navigation.
export const instant = false;

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}