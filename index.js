const express=require('express'),cors=require('cors'),helmet=require('helmet'),path=require('path'),low=require('lowdb'),FileSync=require('lowdb/adapters/FileSync'),{v4:uuid}=require('uuid');
const db=low(new FileSync(path.join(__dirname,'../database/db.json')));
const app=express();
app.use(cors());app.use(helmet({contentSecurityPolicy:false}));app.use(express.json());
app.use(express.static(path.join(__dirname,'../client')));
app.get('/api/categories',(q,r)=>r.json({success:true,data:db.get('categories').value()}));
app.get('/api/products',(q,r)=>{
  let p=db.get('products').value();
  const{category,featured,bestseller,isNew,limit=100,offset=0}=q.query;
  if(category){const c=db.get('categories').find({slug:category}).value();if(c)p=p.filter(x=>x.categoryId===c.id);}
  if(featured)p=p.filter(x=>x.featured);if(bestseller)p=p.filter(x=>x.bestseller);if(isNew)p=p.filter(x=>x.isNew);
  r.json({success:true,total:p.length,data:p.slice(+offset,+offset+ +limit)});
});
app.get('/api/products/:slug',(q,r)=>{
  const p=db.get('products').find({slug:q.params.slug}).value();
  if(!p)return r.status(404).json({success:false,error:'Not found'});
  const related=db.get('products').filter(x=>x.categoryId===p.categoryId&&x.slug!==p.slug).take(4).value();
  r.json({success:true,data:p,related});
});
app.get('/api/search',(q,r)=>{
  const s=(q.query.q||'').toLowerCase();
  if(!s)return r.json({success:true,data:[]});
  r.json({success:true,data:db.get('products').filter(p=>p.name.toLowerCase().includes(s)||p.shortDesc.toLowerCase().includes(s)||(p.modelCode||'').toLowerCase().includes(s)).take(8).value()});
});
app.get('/api/testimonials',(q,r)=>r.json({success:true,data:db.get('testimonials').value()}));
app.post('/api/enquiries',(q,r)=>{
  const{name,email,message}=q.body;
  if(!name||!email||!message)return r.status(400).json({success:false,error:'Name, email and message required'});
  const e={id:uuid(),...q.body,status:'new',createdAt:new Date().toISOString()};
  db.get('enquiries').push(e).write();
  r.json({success:true,message:'Thank you! We will contact you within 24 hours.',data:e});
});
app.post('/api/newsletter',(q,r)=>{
  const{email,name}=q.body;if(!email)return r.status(400).json({success:false,error:'Email required'});
  if(db.get('subscribers').find({email}).value())return r.json({success:true,message:'Already subscribed!'});
  db.get('subscribers').push({id:uuid(),email,name:name||null,createdAt:new Date().toISOString()}).write();
  r.json({success:true,message:'Subscribed! Welcome to FitBulls updates.'});
});
app.post('/api/admin/login',(q,r)=>{
  const u=db.get('users').find({username:q.body.username,password:q.body.password}).value();
  if(!u)return r.status(401).json({success:false,error:'Invalid credentials'});
  r.json({success:true,token:'fb-'+Date.now(),user:{username:u.username,role:u.role}});
});
app.get('/api/admin/stats',(q,r)=>r.json({success:true,data:{
  products:db.get('products').size().value(),categories:db.get('categories').size().value(),
  newEnquiries:db.get('enquiries').filter({status:'new'}).size().value(),
  subscribers:db.get('subscribers').size().value(),
  recentEnquiries:db.get('enquiries').orderBy('createdAt','desc').take(10).value()
}}));
app.get('/api/admin/enquiries',(q,r)=>r.json({success:true,data:db.get('enquiries').orderBy('createdAt','desc').value()}));
app.patch('/api/admin/enquiries/:id',(q,r)=>{db.get('enquiries').find({id:q.params.id}).assign({status:q.body.status}).write();r.json({success:true});});
app.get('/api/admin/subscribers',(q,r)=>r.json({success:true,data:db.get('subscribers').orderBy('createdAt','desc').value()}));
app.get('*',(q,r)=>r.sendFile(path.join(__dirname,'../client/index.html')));
app.listen(3000,()=>console.log('FitBulls → http://localhost:3000'));
