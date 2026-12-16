import jwt from 'jsonwebtoken';

const secreto = () => process.env.JWT_SECRET || 'solo-para-desarrollo';

export const firmar = (usuario) => jwt.sign({ id: usuario.id, usuario: usuario.usuario, nombre: usuario.nombre }, secreto(), { expiresIn: '30d' });

/** Middleware: exige un token válido en "Authorization: Bearer <token>". */
export function requiereSesion(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Debes iniciar sesión' });
  try {
    req.usuario = jwt.verify(token, secreto());
    next();
  } catch {
    res.status(401).json({ error: 'Sesión vencida, entra de nuevo' });
  }
}
