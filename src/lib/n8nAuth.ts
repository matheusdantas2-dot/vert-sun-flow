// Auxiliares de autenticação para os endpoints públicos chamados pelo n8n.
// Não lê variáveis de ambiente: quem chama decide qual token espera.

// Comparação em tempo constante, sem depender de bibliotecas Node.
export function iguais(a: string, b: string) {
  const encoder = new TextEncoder();
  const ba = encoder.encode(a);
  const bb = encoder.encode(b);
  if (ba.length !== bb.length) return false;
  let dif = 0;
  for (let i = 0; i < ba.length; i++) dif |= ba[i]! ^ bb[i]!;
  return dif === 0;
}

// Aceita "Authorization: Bearer <token>" ou o cabeçalho "x-api-key".
export function tokenRecebido(request: Request) {
  const aut = request.headers.get("authorization") || "";
  if (aut.toLowerCase().startsWith("bearer ")) return aut.slice(7).trim();
  const chave = request.headers.get("x-api-key");
  return chave ? chave.trim() : "";
}

export function semAcesso(mensagem: string) {
  return Response.json(
    { erro: mensagem },
    { status: 401, headers: { "Cache-Control": "no-store" } },
  );
}

export function tokenNaoConfigurado() {
  return Response.json(
    { erro: "Token de acesso ainda não configurado no projeto." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
