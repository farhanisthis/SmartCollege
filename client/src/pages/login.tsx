import { useState, type FormEvent } from "react";
import { Redirect } from "wouter";
import { ArrowRight, Eye, EyeOff, GraduationCap } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { login, user, isLoading } = useAuth();

  if (user) return <Redirect to="/" replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || isLoading) return;
    setError("");
    setSubmitting(true);
    try {
      await login(username.trim(), password);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Sign-in failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto grid min-h-dvh max-w-7xl items-stretch gap-6 p-3 sm:p-6 lg:grid-cols-2">
      <section className="relative isolate flex flex-col justify-between overflow-hidden rounded-[2rem] bg-[#153d32] p-6 text-white sm:p-10 lg:p-12">
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -right-32 -z-10 h-[32rem] w-[32rem] rounded-full border-[70px] border-emerald-100/10" />
        <div className="flex items-center gap-3 text-lg font-semibold">
          <span className="rounded-xl bg-emerald-100 p-2 text-[#153d32]"><GraduationCap aria-hidden="true" /></span>
          Smart College
        </div>
        <div className="mt-8 max-w-md lg:mb-20">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">Your class workspace</h1>
          <p className="mt-3 max-w-sm leading-relaxed text-emerald-50/85">Keep up with class announcements, coursework, attendance, and grades.</p>
        </div>
      </section>

      <section className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-6 sm:px-6" data-testid="login-card" aria-labelledby="sign-in-title">
        <h2 id="sign-in-title" className="text-3xl font-semibold tracking-tight" data-testid="login-title">Sign in</h2>
        <p className="mt-2 text-muted-foreground" data-testid="login-description">Use the account provided by your college.</p>
        <form onSubmit={handleSubmit} className="mt-7 space-y-5">
          {error && <Alert variant="destructive" data-testid="login-error"><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input id="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required value={username} onChange={(event) => setUsername(event.target.value)} className="h-12 rounded-xl bg-card" data-testid="input-username" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="h-12 rounded-xl bg-card pr-12" data-testid="input-password" />
              <Button type="button" size="icon" variant="ghost" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute inset-y-0 right-1 my-auto">
                {showPassword ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
              </Button>
            </div>
          </div>
          <Button type="submit" disabled={submitting || isLoading} className="h-12 w-full justify-between rounded-xl" data-testid="button-login">
            {submitting ? "Signing in…" : "Sign in"} <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Button>
        </form>
      </section>
    </main>
  );
}
