"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Loader2, MapPin } from "lucide-react";
import { toast } from "sonner";
import Image from "next/image";
import { cn } from "@/utils/cn";
import { ThemeToggle } from "@/components/theme/theme-toggle";

type Branch = "ANGRA" | "PARATY";

const OPTIONS: { code: Branch; name: string; sub: string; hover: string; dot: string }[] = [
  { code: "ANGRA", name: "Angra dos Reis", sub: "Vê Angra, Paraty e as duas juntas", hover: "hover:border-blue-500 hover:bg-blue-50", dot: "bg-blue-500" },
  { code: "PARATY", name: "Paraty", sub: "Vê somente Paraty", hover: "hover:border-amber-500 hover:bg-amber-50", dot: "bg-amber-500" },
];

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<"password" | "branch">("password");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [picking, setPicking] = useState<Branch | null>(null);

  async function handlePassword(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });

    if (!res.ok) {
      toast.error(
        res.status === 429
          ? "Muitas tentativas. Aguarde alguns minutos e tente de novo."
          : "Senha incorreta"
      );
      setLoading(false);
      return;
    }

    setPassword("");
    setLoading(false);
    setStep("branch");
  }

  async function pickBranch(code: Branch) {
    setPicking(code);
    const res = await fetch("/api/login/branch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ branch: code }),
    });

    if (!res.ok) {
      toast.error(res.status === 401 ? "Sessão expirada. Digite a senha novamente." : "Não foi possível entrar nessa filial");
      setPicking(null);
      if (res.status === 401) setStep("password");
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 relative">
      <ThemeToggle className="absolute top-4 right-4" />
      <div className="w-full max-w-sm">
        <div className="flex justify-center mb-8">
          <div className="rounded-2xl bg-white px-5 py-3 shadow-sm">
          <Image
            src="/logo.png"
            alt="Angra Drywall"
            width={220}
            height={90}
            className="object-contain"
            priority
          />
          </div>
        </div>

        <Card>
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-xl">
              {step === "password" ? "Acesso ao Sistema" : "Qual filial você vai usar?"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {step === "password" ? (
              <form onSubmit={handlePassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="password">Senha</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    autoFocus
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Verificando...
                    </>
                  ) : (
                    "Continuar"
                  )}
                </Button>
              </form>
            ) : (
              <div className="space-y-3">
                {OPTIONS.map((o) => (
                  <button
                    key={o.code}
                    type="button"
                    disabled={picking !== null}
                    onClick={() => pickBranch(o.code)}
                    className={cn(
                      "w-full flex items-center gap-3 text-left rounded-xl border-2 border-border p-4 transition-colors disabled:opacity-60",
                      o.hover
                    )}
                  >
                    <span className={cn("w-10 h-10 rounded-full flex items-center justify-center text-white flex-shrink-0", o.dot)}>
                      {picking === o.code ? <Loader2 className="w-5 h-5 animate-spin" /> : <MapPin className="w-5 h-5" />}
                    </span>
                    <span>
                      <span className="block font-semibold">{o.name}</span>
                      <span className="block text-xs text-muted-foreground">{o.sub}</span>
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setStep("password")}
                  disabled={picking !== null}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mx-auto pt-1"
                >
                  <ArrowLeft className="w-3 h-3" /> Voltar
                </button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
