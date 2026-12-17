require('dotenv').config();
const express = require('express');
const axios = require('axios');
const cors = require('cors');
const app = express();
app.use(cors());
app.use(express.json());

const BASE = "https://sandbox.safaricom.co.ke";

async function getToken(){
  const auth = Buffer.from(`${process.env.DARAJA_CONSUMER_KEY}:${process.env.DARAJA_CONSUMER_SECRET}`).toString('base64');
  const res = await axios.get(`${BASE}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` }
  });
  return res.data.access_token;
}

function timestamp(){
  const d = new Date();
  const pad = n => String(n).padStart(2,'0');
  return `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

app.get('/', (req,res)=> res.send('AEON backend is running'));

app.post('/api/deposit', async (req,res)=>{
  try{
    const { amount, phone } = req.body;
    let cleanPhone = phone.replace(/^0/,'254').replace(/\+/g,'');
    const token = await getToken();
    const ts = timestamp();
    const password = Buffer.from(`${process.env.DARAJA_SHORTCODE}${process.env.DARAJA_PASSKEY}${ts}`).toString('base64');
    const resp = await axios.post(`${BASE}/mpesa/stkpush/v1/processrequest`, {
      BusinessShortCode: process.env.DARAJA_SHORTCODE,
      Password: password,
      Timestamp: ts,
      TransactionType: "CustomerPayBillOnline",
      Amount: amount,
      PartyA: cleanPhone,
      PartyB: process.env.DARAJA_SHORTCODE,
      PhoneNumber: cleanPhone,
      CallBackURL: process.env.DARAJA_CALLBACK_URL,
      AccountReference: "AEONBET",
      TransactionDesc: "AEONBET Deposit"
    }, { headers: { Authorization: `Bearer ${token}` } });
    res.json({ success:true, checkoutId: resp.data.CheckoutRequestID });
  }catch(e){ res.status(500).json({ success:false, error: e.response?.data || e.message }); }
});

app.post('/api/callback', (req,res)=>{
  console.log("CALLBACK:", JSON.stringify(req.body));
  res.json({ ResultCode:0, ResultDesc:"ok" });
});

app.post('/api/withdraw', async (req,res)=>{
  try{
    const { amount, phone } = req.body;
    let cleanPhone = phone.replace(/^0/,'254').replace(/\+/g,'');
    const token = await getToken();
    const resp = await axios.post(`${BASE}/mpesa/b2c/v1/paymentrequest`, {
      InitiatorName: process.env.B2C_INITIATOR_NAME,
      SecurityCredential: process.env.B2C_SECURITY_CREDENTIAL,
      CommandID: "BusinessPayment",
      Amount: amount,
      PartyA: process.env.DARAJA_SHORTCODE,
      PartyB: cleanPhone,
      Remarks: "AEONBET Withdrawal",
      QueueTimeOutURL: process.env.DARAJA_CALLBACK_URL,
      ResultURL: process.env.DARAJA_CALLBACK_URL,
      Occassion: "Withdrawal"
    }, { headers: { Authorization: `Bearer ${token}` } });
    res.json({ success:true, data: resp.data });
  }catch(e){ res.status(500).json({ success:false, error: e.response?.data || e.message }); }
});

app.listen(process.env.PORT || 3000, ()=> console.log("running"));
