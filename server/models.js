import mongoose from 'mongoose';
const {Schema, model} = mongoose;
const text = {type: String, trim: true, required: true, maxlength: 120};
const owner = {type: Schema.Types.ObjectId, required: true, index: true};
export const User = model('User', new Schema({
  name: text, email: {...text, lowercase: true, unique: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/},
  hash: {type: String, required: true, select: false}
}));
export const Account = model('Account', new Schema({owner, name: text, type: text}));
export const Category = model('Category', new Schema({owner, name: text, type: {...text, enum: ['income','expense']}}));
export const Operation = model('Operation', new Schema({
  owner, account: {type: Schema.Types.ObjectId, required: true}, category: {type: Schema.Types.ObjectId, required: true},
  amount: {type: Number, min: 1, max: 1e12, validate: Number.isSafeInteger, required: true},
  date: {...text, validate: value => /^\d{4}-\d\d-\d\d$/.test(value) && !isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value)},
  comment: {type: String, maxlength: 500, default: ''}
}));
