// Regras compartilhadas pelos endpoints públicos de clientes.
export const ORIGENS_LEAD = [
  "trafego",
  "indicacao",
  "prospeccao",
  "reativacao",
  "licitacao",
  "whatsapp",
] as const;

export type OrigemLeadApi = (typeof ORIGENS_LEAD)[number];

export const CLIENTE_CAMPOS =
  "id, nome, telefone, whatsapp, origem, opt_out, consentimento_whatsapp, created_at" as const;

export type ClientePublico = {
  id: string;
  nome: string;
  telefone: string | null;
  whatsapp: string | null;
  origem: string;
  opt_out: boolean;
  consentimento_whatsapp: boolean | null;
  created_at: string;
};

export type NovoClientePublico = {
  nome: string;
  telefone: string;
  origem: OrigemLeadApi;
  consentimento_whatsapp: boolean | null;
};

export function normalizarTelefone(valor: string) {
  const digitos = valor.replace(/\D/g, "");
  return digitos.length === 10 || digitos.length === 11 ? `55${digitos}` : digitos;
}

export function telefoneValido(normalizado: string) {
  return /^55\d{10,11}$/.test(normalizado);
}

export function telefoneLocal(normalizado: string) {
  return normalizado.startsWith("55") && (normalizado.length === 12 || normalizado.length === 13)
    ? normalizado.slice(2)
    : normalizado;
}

// O padrão encontra também telefones com máscara; a confirmação exata é feita em telefoneCorresponde.
export function telefonePadraoBusca(normalizado: string) {
  return `*${telefoneLocal(normalizado).split("").join("*")}*`;
}

export function telefoneCorresponde(valor: string | null | undefined, normalizado: string) {
  return !!valor && normalizarTelefone(valor) === normalizado;
}
