// src/server.js
const express = require('express');
require('dotenv').config();
const { checkConnection } = require('./db/pgConnection.js')



checkConnection()



const app = require("./app");
  
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
  });
  

const PORT = process.env.PORT || 10001;
app.listen(PORT, () => {
  console.log(`App listening on ${PORT}`);
});
