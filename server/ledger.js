import {Router} from 'express';
import {Account,Category,Operation} from './models.js';
export const ledger = Router();
for (const [path,Model] of [['accounts',Account],['categories',Category],['operations',Operation]]) {
  const base = '/' + path;
  const owned = req => ({owner:req.owner,_id:req.params.id});
  ledger.get(base, async (req,res) => res.json(await Model.find({owner:req.owner}).sort({date:-1,_id:-1})));
  ledger.get(base+'/:id', async (req,res) => {
    const item = await Model.findOne(owned(req));
    if (!item) return res.sendStatus(404);
    res.json(item);
  });
  async function save(req,res) {
    const item = req.params.id ? await Model.findOne(owned(req)) : new Model({owner:req.owner});
    if (!item) return res.sendStatus(404);
    const fields = Model === Operation ? ['account','category','amount','date','comment'] : ['name','type'];
    for (const field of fields) if (Object.hasOwn(req.body,field)) item.set(field,req.body[field]);
    await item.validate();
    if (Model === Operation) {
      const [account,category] = await Promise.all([Account.exists({_id:item.account,owner:req.owner}),Category.exists({_id:item.category,owner:req.owner})]);
      if (!account || !category) return res.status(400).json({error:'Выберите свои счёт и категорию'});
    }
    await item.save();
    res.status(req.params.id ? 200 : 201).json(item);
  }
  ledger.post(base,save);
  ledger.patch(base+'/:id',save);
}
ledger.delete('/operations/:id', async (req,res) => {
  const item = await Operation.findOneAndDelete({_id:req.params.id,owner:req.owner});
  res.sendStatus(item ? 204 : 404);
});
