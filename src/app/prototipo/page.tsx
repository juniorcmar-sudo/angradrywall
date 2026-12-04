"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/utils/cn";
import { useProto } from "@/modules/prototipo/proto-context";
import { Branch } from "@/modules/prototipo/data";

const OPTIONS: { b: Branch; name: string; sub: string; ring: string; dot: string }[] = [
  { b: "ANGRA", name: "Angra dos Reis", sub: "Vê Angra, Paraty e as duas juntas", ring: "hover:border-blue-500 hover:bg-blue-50", dot: "bg-blue-500" },
  { b: "PARATY", name: "Paraty", sub: "Vê somente Paraty", ring: "hover:border-amber-500 hover:bg-amber-50", dot: "bg-amber-500" },
];

export default function ProtoLogin() {
  const router = useRouter();
  const { login } = useProto();
  const [step, setStep] = useState<"password" | "branch">("password");
  const [password, setPassword] = useState("");

  function pick(b: Branch) {
    login(b);
    router.push("/prototipo/dashboard");
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="flex justify-center mb-8">
          <Image src="/logo.png" alt="Angra Drywall" width={220} height={90} className="object-contain" priority />
        </div>
        <Card>
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-xl">{step === "password" ? "Acesso ao Sistema" : "Qual filial você vai usar?"}</CardTitle>
          </CardHeader>
          <CardContent>
            {step === "password" ? (
              <form onSubmit={(e) => { e.preventDefault(); setStep("branch"); }} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="pw">Senha</Label>
                  <Input id="pw" type="password" placeholder="(protótipo: qualquer senha)" value={password}
                    onChange={(e) => setPassword(e.target.value)} autoFocus />
                </div>
                <Button type="submit" className="w-full">Continuar</Button>
              </form>
            ) : (
              <div className="space-y-3">
                {OPTIONS.map((o) => (
                  <button key={o.b} onClick={() => pick(o.b)}
                    className={cn("w-full flex items-center gap-3 text-left rounded-xl border-2 border-border p-4 transition-colors", o.ring)}>
                    <span className={cn("w-10 h-10 rounded-full flex items-center justify-center text-white flex-shrink-0", o.dot)}>
                      <MapPin className="w-5 h-5" />
                    </span>
                    <span>
                      <span className="block font-semibold">{o.name}</span>
                      <span className="block text-xs text-muted-foreground">{o.sub}</span>
                    </span>
                  </button>
                ))}
                <button onClick={() => setStep("password")} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mx-auto pt-1">
                  <ArrowLeft className="w-3 h-3" /> Voltar
                </button>
              </div>
            )}
          </CardContent>
        </Card>
        <p className="text-center text-xs text-muted-foreground mt-4">Protótipo com dados fictícios</p>
      </div>
    </div>
  );
}
