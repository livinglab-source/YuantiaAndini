import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Tanaman from "./pages/Tanaman";
import Grafik from "./pages/Grafik";
import Histori from "./pages/Histori";

function App() {

  return (

    <BrowserRouter>

      <Routes>

        <Route
          path="/"
          element={<Navigate to="/login" />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/dashboard"
          element={<Dashboard />}
        />

        <Route
          path="/tanaman"
          element={<Tanaman />}
        />

        <Route
          path="/grafik"
          element={<Grafik />}
        />

        <Route
          path="/histori"
          element={<Histori />}
        />

      </Routes>

    </BrowserRouter>

  );
}

export default App;