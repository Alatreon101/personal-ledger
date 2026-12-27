import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Provider,useSelector} from 'react-redux';
import {BrowserRouter,Routes,Route,Link,Navigate,useLocation,useNavigate,useParams} from 'react-router-dom';
import {api,store,signIn,useLedger} from './data';
import './style.css';

const money=cents=>(cents/100).toLocaleString('ru-RU',{style:'currency',currency:'RUB'});
const typeNames={income:'Доход',expense:'Расход'};
const titles={accounts:'Счёт',categories:'Категория',operations:'Операция'};
function Field({label,children,...props}) {
  return <label>{label}{children || <input required {...props}/>}</label>;
}
function Form({onSave,children,button='Сохранить'}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(event) {
    event.preventDefault();
    const values=Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);setError('');
    try {await onSave(values)} catch(e){setError(e.message)} finally {setBusy(false)}
  }
  return <form onSubmit={submit}>{children}{error && <p role="alert">{error}</p>}<button disabled={busy}>{busy?'Сохранение…':button}</button></form>;
}
function Credentials() {
  const [register,toggle]=useState(false);
  return <section><h1>{register?'Регистрация':'Вход'}</h1><Form key={String(register)} button={register?'Создать профиль':'Войти'} onSave={async values=>signIn(await api('auth/'+(register?'register':'login'),'POST',values))}>
    {register && <Field label="Имя" name="name"/>}<Field label="Почта" type="email" name="email"/>
    <Field label="Пароль" type="password" name="password" minLength={register?8:1}/></Form>
    <button className="secondary" onClick={()=>toggle(!register)}>{register?'Уже есть профиль? Войти':'Зарегистрироваться'}</button></section>;
}
function Profile({session}) {
  const [saved,setSaved]=useState(false);
  return <section><h1>Настройки профиля</h1><Form onSave={async values=>{
    signIn({...session,user:await api('profile','PATCH',values)});setSaved(true);
  }}><Field label="Имя" name="name" defaultValue={session.user.name}/><Field label="Почта" name="email" type="email" defaultValue={session.user.email}/></Form>{saved && <p>Профиль сохранён</p>}</section>;
}
function Dashboard({accounts,categories,operations}) {
  const totals={income:0,expense:0},balances={};
  const types=new Map(categories.map(c=>[c._id,c.type]));
  for(const op of operations){
    const type=types.get(op.category);
    totals[type]+=op.amount;
    balances[op.account]=(balances[op.account] || 0)+(type==='income'?op.amount:-op.amount);
  }
  return <><h1>Обзор бюджета</h1><Link to="/operations/new">+ Новая операция</Link>
    <section><h2>Доходы и расходы за всё время</h2>{Object.entries(typeNames).map(([type,title])=><p key={type}>{title}: <b>{money(totals[type])}</b><progress aria-label={title} value={totals[type]} max={Math.max(1,...Object.values(totals))}/></p>)}</section>
    <div className="grid">{[['accounts','Счета',accounts],['categories','Категории',categories]].map(([path,title,list])=><section key={path}><h2>{title}</h2><Link to={`/${path}/new`}>+ Добавить</Link>{!list.length && <p>Пока пусто</p>}{list.map(i=><p key={i._id}><Link to={`/${path}/${i._id}`}>{i.name}</Link> · {path==='accounts'?`${i.type} · ${money(balances[i._id] || 0)}`:typeNames[i.type]}</p>)}</section>)}</div></>;
}
function Options({items}) {
  return items.map(i=><option key={i._id} value={i._id}>{i.name}{typeNames[i.type] && ` · ${typeNames[i.type]}`}</option>);
}
function History({accounts,categories,operations}) {
  const [filters,setFilters]=useState({}),[page,setPage]=useState(1);
  function filter(field){return e=>{setFilters({...filters,[field]:e.target.value});setPage(1)}}
  const rows=operations.filter(o=>(!filters.account || o.account===filters.account) && (!filters.category || o.category===filters.category) && (!filters.from || o.date>=filters.from) && (!filters.to || o.date<=filters.to));
  const pages=Math.max(1,Math.ceil(rows.length/10));
  return <><h1>История операций</h1><Link to="/operations/new">+ Новая операция</Link><section className="grid">
    <Field label="С даты" type="date" onChange={filter('from')}/><Field label="По дату" type="date" onChange={filter('to')}/>
    {[['account','Счёт',accounts],['category','Категория',categories]].map(([field,title,items])=><Field key={field} label={title}><select onChange={filter(field)}><option value="">Все</option><Options items={items}/></select></Field>)}</section>
    <section>{rows.slice((page-1)*10,page*10).map(o=>{
      const cat=categories.find(c=>c._id===o.category);
      return <p key={o._id}><Link to={'/operations/'+o._id}>{o.date} · {cat?.name} · {money(cat?.type==='expense'?-o.amount:o.amount)}</Link> · {accounts.find(a=>a._id===o.account)?.name}</p>;
    })}{!rows.length && <p>Операций по этим условиям нет.</p>}
    <button disabled={page===1} onClick={()=>setPage(page-1)}>Назад</button> {page} / {pages} <button disabled={page===pages} onClick={()=>setPage(page+1)}>Далее</button></section></>;
}
function Editor({kind,id,data}) {
  const navigate=useNavigate(),item=data.item || {};
  const [error,setError]=useState(''),[deleting,setDeleting]=useState(false);
  const existing=id!=='new',op=kind==='operations';
  const destination=op?'/history':'/';
  if(op && (!data.accounts.length || !data.categories.length)) return <section><h1>Новая операция</h1><p>Сначала добавьте счёт и категорию.</p><Link to="/">К обзору бюджета</Link></section>;
  const now=new Date();
  const today=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  return <section><h1>{titles[kind]}: {existing?'редактирование':'добавление'}</h1><Form onSave={async values=>{
    if(op) values.amount=Math.round(Number(values.amount)*100);
    await api(existing?`${kind}/${id}`:kind,existing?'PATCH':'POST',values);
    navigate(destination);
  }}>{op?<><Field label="Дата" type="date" name="date" defaultValue={item.date || today}/>
    <Field label="Сумма, ₽" name="amount" type="number" step=".01" min=".01" defaultValue={existing?item.amount/100:''}/>
    {[['account','Счёт',data.accounts],['category','Категория',data.categories]].map(([name,label,items])=><Field key={name} label={label}><select name={name} defaultValue={item[name]}><Options items={items}/></select></Field>)}
    <Field label="Комментарий" name="comment" required={false} defaultValue={item.comment} maxLength={500}/></>:<>
    <Field label="Название" name="name" defaultValue={item.name} maxLength={120}/>
    {kind==='accounts'?<Field label="Тип счёта" name="type" placeholder="Например, дебетовая карта" defaultValue={item.type}/>:<Field label="Тип категории"><select name="type" defaultValue={item.type || 'expense'}><option value="expense">Расход</option><option value="income">Доход</option></select></Field>}</>}</Form>
    {op && existing && <button className="secondary" disabled={deleting} onClick={async ()=>{
      if(!confirm('Удалить эту операцию?')) return;
      setDeleting(true);
      try {await api(`${kind}/${id}`,'DELETE');navigate(destination)}catch(e){setError(e.message);setDeleting(false)}
    }}>{deleting?'Удаление…':'Удалить операцию'}</button>}{error && <p role="alert">{error}</p>}</section>;
}
function LedgerPage({page}) {
  const {kind,id}=useParams();
  const valid=!kind || Object.hasOwn(titles,kind);
  const data=useLedger(valid && id && id!=='new'?`${kind}/${id}`:null);
  if(!valid) return <p>Страница не найдена</p>;
  if(!data) return <p role="status">Загрузка бюджета…</p>;
  if(data.error) return <p role="alert">{data.error}</p>;
  if(page==='home') return <Dashboard {...data}/>;
  if(page==='history') return <History {...data}/>;
  return <Editor kind={kind} id={id} data={data}/>;
}
function App() {
  const session=useSelector(s=>s.value),location=useLocation();
  return <><header><strong>Личный бюджет</strong>{session && <nav><Link to="/">Главная</Link><Link to="/history">История</Link><Link to="/profile">{session.user.name}</Link><button onClick={()=>signIn(null)}>Выйти</button></nav>}</header><main>
    {!session?<Credentials/>:<Routes key={location.pathname}><Route path="/" element={<LedgerPage page="home"/>}/><Route path="/history" element={<LedgerPage page="history"/>}/><Route path="/profile" element={<Profile session={session}/>}/><Route path="/:kind/:id" element={<LedgerPage/>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes>}</main></>;
}
createRoot(document.getElementById('root')).render(<Provider store={store}><BrowserRouter><App/></BrowserRouter></Provider>);
