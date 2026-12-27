import {Router} from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {User} from './models.js';
export const auth = Router();
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) throw Error('JWT_SECRET: требуется минимум 32 символа');
const profile = ({name,email}) => ({name,email});
auth.post('/:action', async (req,res) => {
  const {name,email,password} = req.body;
  if (!['register','login'].includes(req.params.action)) return res.sendStatus(404);
  if (typeof email !== 'string' || typeof password !== 'string' || Buffer.byteLength(password)>72)
    return res.status(400).json({error:'Проверьте почту и пароль (до 72 байт)'});
  let user;
  if (req.params.action === 'register') {
    if (password.length < 8) return res.status(400).json({error:'Пароль должен содержать минимум 8 символов'});
    user = await User.create({name,email,hash:await bcrypt.hash(password,12)});
  } else {
    user = await User.findOne({email:email.trim().toLowerCase()}).select('+hash');
    if (!user || !await bcrypt.compare(password,user.hash)) return res.status(401).json({error:'Неверная почта или пароль'});
  }
  res.json({user:profile(user),token:jwt.sign({},secret,{subject:String(user._id),expiresIn:'12h'})});
});
export function requireUser(req,res,next) {
  try { req.owner = jwt.verify(req.headers.authorization?.replace(/^Bearer /,''),secret).sub; }
  catch { return res.status(401).json({error:'Войдите в систему'}); }
  next();
}
export async function updateProfile(req,res) {
  const {name,email} = req.body;
  const user = await User.findById(req.owner);
  user.set({name,email});
  await user.save();
  res.json(profile(user));
}
