// src/server.js
const express = require('express');
require('dotenv').config();
const { checkConnection } = require('./db/pgConnection.js')



checkConnection()

// mount routes here...
// e.g., app.use('/auth', require('./routes/auth.routes'));
const { queryDatabase } = require('./db/pgConnection.js');

const app = require("./app");

const PORT = process.env.PORT || 10001;
app.listen(PORT, () => {
  console.log(`App listening on ${PORT}`);
});
