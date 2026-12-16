import { Route, Routes } from 'react-router-dom'
import { Guard } from './auth'
import Home from './pages/Home'
import Login from './pages/Login'
import Portal from './pages/Portal'
import Admin from './pages/Admin'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/entrar" element={<Login />} />
      <Route path="/portal/*" element={<Guard roles={['dentist', 'lab', 'admin']}><Portal /></Guard>} />
      <Route path="/admin/*" element={<Guard roles={['lab', 'admin']}><Admin /></Guard>} />
      <Route path="*" element={<Home />} />
    </Routes>
  )
}
