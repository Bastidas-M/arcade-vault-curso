/**
 * Requisitos de una contraseña nueva. Deben coincidir con "Password requirements"
 * de Supabase, que es quien los impone de verdad: esto solo avisa antes de enviar.
 */
export const PASSWORD_RULES = [
  { label: "8 caracteres", test: (p: string) => p.length >= 8 },
  { label: "una minúscula", test: (p: string) => /[a-z]/.test(p) },
  { label: "una mayúscula", test: (p: string) => /[A-Z]/.test(p) },
  { label: "un número", test: (p: string) => /[0-9]/.test(p) },
  // Los mismos símbolos que acepta Supabase.
  { label: "un símbolo", test: (p: string) => /[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/.test(p) },
];

/** Etiquetas de los requisitos que la contraseña todavía no cumple. */
export const missingPasswordRules = (password: string) =>
  PASSWORD_RULES.filter((rule) => !rule.test(password)).map((rule) => rule.label);
