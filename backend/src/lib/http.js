/** Error con código HTTP para responder al cliente. */
export class ErrorHttp extends Error {
  constructor(status, mensaje) {
    super(mensaje);
    this.status = status;
  }
}

/** Valida req.body con un esquema zod y devuelve los datos limpios. */
export function validar(esquema, datos) {
  const r = esquema.safeParse(datos);
  if (!r.success) {
    const i = r.error.issues[0];
    throw new ErrorHttp(400, i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message);
  }
  return r.data;
}
