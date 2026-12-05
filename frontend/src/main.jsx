
import React from 'react'
import ReactDOM from 'react-dom/client' // This is the missing line!
import App from './App.jsx'

import { BrowserRouter } from 'react-router-dom';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter> {/* <--- THIS MUST BE HERE */}
      <App />
    </BrowserRouter>
  </React.StrictMode>
);