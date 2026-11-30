import { NavLink, useLocation } from "react-router-dom";

function Navbar() {
  const location = useLocation();

  // =====================================================
  // JUDUL HALAMAN SESUAI URL
  // =====================================================

  const getPageTitle = () => {
    if (location.pathname === "/tanaman") {
      return "Informasi Tanaman";
    }

    if (location.pathname === "/grafik") {
      return "Grafik";
    }

    if (location.pathname === "/histori") {
      return "Histori";
    }

    return "Dashboard";
  };

  return (
    <>
      {/* =================================================
          JUDUL HALAMAN - KIRI
      ================================================= */}

      <div className="page-title">
        {getPageTitle()}
      </div>


      {/* =================================================
          NAVBAR - KANAN
      ================================================= */}

      <nav className="navbar">

        {/* MENU NAVBAR */}

        <div className="nav-menu">

          <NavLink to="/dashboard">
            Dashboard
          </NavLink>

          <NavLink to="/tanaman">
            Informasi Tanaman
          </NavLink>

          <NavLink to="/grafik">
            Grafik
          </NavLink>

          <NavLink to="/histori">
            Histori
          </NavLink>

        </div>


        {/* LOGOUT TERPISAH */}

        <button className="logout">
          Logout
        </button>

      </nav>


      {/* =================================================
          STYLE
      ================================================= */}

      <style>{`

        /* =================================================
           JUDUL HALAMAN
        ================================================= */

        .page-title {

          position: absolute;

          top: 22px;
          left: 30px;

          z-index: 1000;

          display: flex;

          align-items: center;
          justify-content: center;

          min-height: 48px;

          padding: 0 18px;

          border:
            1.3px solid #555;

          border-radius:
            25px;

          background:
            rgba(255, 255, 255, 0.12);

          color:
            #26332f;

          font-size:
            16px;

          font-weight:
            500;

          white-space:
            nowrap;

          backdrop-filter:
            blur(8px);

          -webkit-backdrop-filter:
            blur(8px);
        }


        /* =================================================
           NAVBAR
        ================================================= */

        .navbar {

          position: absolute;

          top: 22px;
          right: 28px;

          z-index: 1000;

          display: flex;

          align-items: center;

          justify-content: flex-end;

          gap: 10px;

          padding: 0;

          margin: 0;

          background:
            transparent;

          border:
            none;

          box-shadow:
            none;
        }


        /* =================================================
           MENU NAVBAR
        ================================================= */

        .nav-menu {

          height: 54px;

          display: flex;

          align-items: center;

          gap: 0;

          padding: 0 5px;

          background:
            rgba(255, 255, 255, 0.42);

          border:
            1px solid
            rgba(255, 255, 255, 0.50);

          border-radius:
            28px;

          backdrop-filter:
            blur(14px);

          -webkit-backdrop-filter:
            blur(14px);

          box-shadow:
            0 4px 12px
            rgba(0, 0, 0, 0.06);
        }


        /* =================================================
           LINK NAVBAR
        ================================================= */

        .nav-menu a {

          height: 46px;

          display: flex;

          align-items: center;

          justify-content: center;

          padding:
            0 18px;

          border-radius:
            24px;

          text-decoration:
            none;

          color:
            #26332f;

          font-size:
            13px;

          font-weight:
            500;

          white-space:
            nowrap;

          transition:
            all 0.2s ease;
        }


        /* =================================================
           HOVER
        ================================================= */

        .nav-menu a:hover {

          color:
            #4f8d68;

          background:
            rgba(255, 255, 255, 0.30);
        }


        /* =================================================
           MENU AKTIF
        ================================================= */

        .nav-menu a.active {

          color:
            #ffffff;

          background:
            rgba(139, 201, 143, 0.88);

          font-weight:
            500;

          box-shadow:
            0 2px 5px
            rgba(0, 0, 0, 0.04);
        }


        /* =================================================
           LOGOUT TERPISAH
        ================================================= */

        .logout {

          height: 54px;

          min-width: 120px;

          padding:
            0 24px;

          border:
            1px solid
            rgba(255, 255, 255, 0.50);

          outline:
            none;

          border-radius:
            28px;

          background:
            rgba(255, 255, 255, 0.42);

          backdrop-filter:
            blur(14px);

          -webkit-backdrop-filter:
            blur(14px);

          color:
            #e05a5a;

          font-family:
            inherit;

          font-size:
            13px;

          font-weight:
            500;

          cursor:
            pointer;

          box-shadow:
            0 4px 12px
            rgba(0, 0, 0, 0.06);

          transition:
            all 0.2s ease;
        }


        .logout:hover {

          background:
            rgba(255, 255, 255, 0.55);

          color:
            #d94b4b;

          transform:
            translateY(-1px);
        }


        .logout:active {

          transform:
            scale(0.97);
        }


        /* =================================================
           TABLET
        ================================================= */

        @media (max-width: 1200px) {

          .page-title {

            left:
              25px;
          }

          .navbar {

            right:
              25px;
          }

          .nav-menu a {

            padding:
              0 14px;

            font-size:
              12px;
          }

          .logout {

            min-width:
              105px;

            padding:
              0 18px;
          }

        }


        /* =================================================
           MOBILE
        ================================================= */

        @media (max-width: 700px) {

          .page-title {

            position:
              relative;

            top:
              auto;

            left:
              auto;

            width:
              fit-content;

            margin:
              15px 10px 5px;

            min-height:
              42px;

            font-size:
              14px;
          }


          .navbar {

            position:
              relative;

            top:
              auto;

            right:
              auto;

            width:
              100%;

            justify-content:
              center;

            padding:
              8px;

            gap:
              6px;
          }


          .nav-menu {

            height:
              44px;
          }


          .nav-menu a {

            height:
              38px;

            padding:
              0 8px;

            font-size:
              10px;
          }


          .logout {

            height:
              44px;

            min-width:
              70px;

            padding:
              0 10px;

            font-size:
              10px;
          }

        }

      `}</style>
    </>
  );
}

export default Navbar;