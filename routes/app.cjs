// Overall Flow
// React fetches -> Express app -> matching routes -> awaits SQL quereis -> converts to JSON -> Frontend react state.
const express=require('express');
const cors=require('cors');
const db=require('../db.cjs');
const {requireLogin,logout}=require('./auth.cjs');
const app=express();

app.use(cors({origin:['http://localhost:5173','http://127.0.0.1:5173']}));
app.use(express.json({limit:'100kb'}));
// TEST USE http://localhost:3000/api/health
app.get('/api/health',async(req,res)=>{ await db.query('SELECT 1'); res.json({message:'Database connected.'}); });
app.post('/api/logout',requireLogin,logout);
app.use('/api/patients',require('./patient.cjs'));
app.use('/api/doctors',require('./doctor.cjs'));
app.use('/api/appointments',require('./appointment.cjs'));
app.use('/api/admin', require('./admin.cjs'));
const awarenessRouter = require('./awareness.cjs');
app.use('/api/awareness', awarenessRouter);
app.use((req,res)=>res.status(404).json({error:'API route not found.'}));

// Express 5 sends rejected async route promises here. No repeated try/catch in every route.
app.use((err,req,res,next)=>{
  if (err.code==='ER_DUP_ENTRY') return res.status(409).json({error:'This record already exists or the slot is taken.'});
  if (err.code==='ER_NO_REFERENCED_ROW_2') return res.status(400).json({error:'A referenced record does not exist.'});
  if (err.status && err.status<500) return res.status(err.status).json({error:err.message});
  console.error(err.code || err.message);
  res.status(500).json({error:'Server/database error. Check XAMPP, schema upgrade and server terminal.'});
});
if (require.main===module) app.listen(3000,'127.0.0.1',()=>console.log('Backend running at http://localhost:3000'));
module.exports=app;
