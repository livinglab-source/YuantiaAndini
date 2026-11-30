import { getLegacyHistory, getPlantBatches, getLatest } from "../services/livlabApi";
import { useEffect, useState } from "react";
import Navbar from "../components/Navbar";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";



function Grafik() {

  // =====================================================
  // STATE
  // =====================================================

  const [dataGrafik, setDataGrafik] = useState([]);
  const [dataHistory, setDataHistory] = useState([]);
  const [batches, setBatches] = useState([]);

  const [selectedBatch, setSelectedBatch] =
    useState("Semua");

  const [parameter, setParameter] =
    useState("Semua");

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [appliedParameter, setAppliedParameter] = useState("Semua");
  const [hasSubmitted, setHasSubmitted] = useState(false);


  // =====================================================
  // AMBIL DATA BATCH
  // =====================================================

  const loadBatches = async () => {

    try {

      const response = {ok:true,json:async()=>({status:'success',data:await getPlantBatches()})};

      if (!response.ok) {
        throw new Error(
          "Gagal mengambil data batch"
        );
      }

      const result =
        await response.json();

      if (
        result.status === "success"
      ) {

        setBatches(
          result.data || []
        );

      }

    } catch (err) {

      console.error(
        "Gagal mengambil batch:",
        err
      );

    }

  };


  // =====================================================
  // AMBIL DATA HISTORY
  // =====================================================

  const loadHistory = async () => {

    try {

      setLoading(true);
      setError("");

      const response = {ok:true,json:getLegacyHistory};

      if (!response.ok) {

        throw new Error(
          "Gagal mengambil data histori"
        );

      }

      const result =
        await response.json();

      if (
        result.status !== "success"
      ) {

        throw new Error(
          result.message ||
          "Data histori gagal diambil"
        );

      }


      // =================================================
      // FORMAT DATA
      // =================================================

      const formattedData =
        (result.data || [])
          .map((item) => {

            const date =
              new Date(
                item._time ||
                item.timestamp
              );


            if (
              isNaN(
                date.getTime()
              )
            ) {
              return null;
            }


            return {

              rawDate: date,

              timestamp:
                date.getTime(),

              // Untuk sumbu X
              tanggal:
                date.toLocaleDateString(
                  "id-ID",
                  {
                    day: "2-digit",
                    month: "2-digit",
                  }
                ),

              waktu:
                date.toLocaleTimeString(
                  "id-ID",
                  {
                    hour: "2-digit",
                    minute: "2-digit",
                  }
                ),

              tds:
                angkaSensor(item.tds_aktual),

              setpoint:
                angkaSensor(item.setpoint),

              suhu:
                angkaSensor(item.suhu_air),

              ph:
                angkaSensor(item.ph_aktual),

              tinggi_air:
                angkaSensor(item.tinggi_air),

            };

          })
          .filter(
            (item) =>
              item !== null
          );


      setDataHistory(
        formattedData
      );


      return formattedData;


    } catch (err) {

      console.error(err);

      setError(
        "Tidak dapat mengambil data dari backend LivLab."
      );

    } finally {

      setLoading(false);

    }

  };


  // =====================================================
  // LOAD AWAL
  // =====================================================

  useEffect(() => {

    loadBatches();
    loadHistory().then((history) => {
      if (history) {
        setDataGrafik(history);
        setHasSubmitted(true);
      }
    });

  }, []);


  // =====================================================
  // FILTER BATCH
  // 1 BATCH = 30 HARI
  // =====================================================

  const filterByBatch = (batchName) => {
    setSelectedBatch(batchName);
    setHasSubmitted(false);
  };

  const handleTampilkanGrafik = async () => {
    if (!selectedBatch || !parameter) return;
    setHasSubmitted(false);
    const history = await loadHistory();
    if (!history) return;

    let filtered = history;
    if (selectedBatch !== "Semua") {
      const selected = batches.find((item) => String(item.batch) === String(selectedBatch));
      if (!selected) {
        filtered = [];
      } else {
        const tanggalMulai = new Date(selected.tanggal_masuk_nft);
        if (Number.isNaN(tanggalMulai.getTime())) {
          filtered = [];
        } else {
          tanggalMulai.setHours(0, 0, 0, 0);
          const tanggalAkhir = new Date(tanggalMulai);
          tanggalAkhir.setDate(tanggalAkhir.getDate() + 29);
          tanggalAkhir.setHours(23, 59, 59, 999);
          filtered = history.filter((item) =>
            item.rawDate >= tanggalMulai && item.rawDate <= tanggalAkhir
          );
        }
      }
    }
    setDataGrafik(filtered);
    setAppliedParameter(parameter);
    setHasSubmitted(true);
  };

  // Maksimal 60 pembacaan terakhir supaya garis tidak terlalu padat.
  const chartData = [...dataGrafik]
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-60);

  // EMA hanya untuk tampilan garis, data sensor asli tidak diubah.
  // Alpha 0.35: semakin kecil nilainya, semakin halus pergerakan garis.
  const smoothKeys = ["tds", "suhu", "ph", "tinggi_air"];
  const previous = {};
  const smoothChartData = chartData.map((point) => {
    const row = { ...point };
    for (const key of smoothKeys) {
      const value = point[key];
      if (value === null || value === undefined || !Number.isFinite(Number(value))) {
        row[`${key}_smooth`] = null;
        delete previous[key];
      } else {
        const raw = Number(value);
        const smooth = previous[key] === undefined ? raw : 0.35 * raw + 0.65 * previous[key];
        previous[key] = smooth;
        row[`${key}_smooth`] = Number(smooth.toFixed(3));
      }
    }
    return row;
  });

  const formatSumbuWaktu = (value) => {
    const d = new Date(Number(value));
    return Number.isNaN(d.getTime()) ? "-" : d.toLocaleString("id-ID", {
      day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
    });
  };

  const formatTanggalSumbu = (value) => {
    const d = new Date(Number(value));
    return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
  };

  const angkaSensor = (value) => {
    if (value === null || value === undefined || value === "") return null;
    const angka = Number(value);
    return Number.isFinite(angka) ? angka : null;
  };

  // =====================================================
  // GRAFIK TDS
  // =====================================================

  const renderTDS = () => {

    return (

      <div className="chart-card">

        <div className="chart-header">

          <div>

            <h3>
              Grafik Monitoring TDS
            </h3>

            <span>
              TDS (ppm)
            </span>

          </div>

        </div>


        {dataGrafik.length === 0 ? (

          <div className="empty-chart">
            Belum ada data historis.
          </div>

        ) : (

          <ResponsiveContainer
            width="100%"
            height={300}
          >

            <LineChart
              data={smoothChartData}
              margin={{
                top: 5,
                right: 15,
                left: 0,
                bottom: 5,
              }}
            >

              <CartesianGrid
                strokeDasharray="5 5"
                stroke="#d7d7d7"
              />


              {/* TANGGAL 30 HARI */}

              <XAxis
                dataKey="timestamp"
                type="number"
                scale="time"
                domain={["dataMin", "dataMax"]}
                tickFormatter={formatTanggalSumbu}
                interval="preserveStartEnd"
                tick={{
                  fontSize: 9,
                  fill: "#555",
                }}
                axisLine={{
                  stroke: "#d5d5d5",
                }}
                tickLine={false}
                minTickGap={35}
              />


              <YAxis
                domain={["auto", "auto"]}
                tick={{
                  fontSize: 9,
                  fill: "#555",
                }}
                axisLine={false}
                tickLine={false}
                width={35}
              />


              <Tooltip
                contentStyle={{
                  borderRadius: "8px",
                  border:
                    "1px solid #ddd",
                  fontSize: "10px",
                }}

                labelFormatter={(label) => `Waktu: ${formatSumbuWaktu(label)}`}

                formatter={(
                  value,
                  name
                ) => {

                  if (
                    name ===
                    "TDS Aktual"
                  ) {
                    return [
                      `${value} ppm`,
                      name,
                    ];
                  }

                  return [
                    `${value} ppm`,
                    name,
                  ];

                }}

              />


              <Legend
                verticalAlign="top"
                align="right"
                height={25}
                wrapperStyle={{
                  fontSize: "9px",
                }}
              />


              <Line
                type="monotone"
                connectNulls={false}
                dataKey="tds_smooth"
                name="TDS"
                stroke="#4c91d9"
                strokeWidth={1.8}
                dot={{ r: 2.2, fill: "#4c91d9", strokeWidth: 0 }}
                activeDot={{
                  r: 4,
                }}
                isAnimationActive={true}
                animationDuration={900}
              />


              <Line
                type="monotone"
                connectNulls={false}
                dataKey="setpoint"
                name="Setpoint"
                stroke="#e77c7c"
                strokeWidth={1.3}
                strokeDasharray="8 6"
                dot={false}
              />

            </LineChart>

          </ResponsiveContainer>

        )}

      </div>

    );

  };


  // =====================================================
  // GRAFIK SUHU
  // =====================================================

  const renderSuhu = () => {

    return (

      <div className="chart-card">

        <div className="chart-header">

          <div>

            <h3>
              Grafik Monitoring Suhu
            </h3>

            <span className="green-text">
              Suhu Air (°C)
            </span>

          </div>

        </div>


        <ResponsiveContainer
          width="100%"
          height={300}
        >

          <LineChart
            data={smoothChartData}
            margin={{
              top: 5,
              right: 15,
              left: 0,
              bottom: 5,
            }}
          >

            <CartesianGrid
              strokeDasharray="5 5"
              stroke="#d7d7d7"
            />


            <XAxis
              dataKey="timestamp"
                type="number"
                scale="time"
                domain={["dataMin", "dataMax"]}
                tickFormatter={formatTanggalSumbu}
                interval="preserveStartEnd"
              tick={{
                fontSize: 9,
                fill: "#555",
              }}
              axisLine={{
                stroke: "#d5d5d5",
              }}
              tickLine={false}
              minTickGap={35}
            />


            <YAxis
              domain={["auto", "auto"]}
              tick={{
                fontSize: 9,
                fill: "#555",
              }}
              axisLine={false}
              tickLine={false}
            />


            <Tooltip
              contentStyle={{
                borderRadius: "8px",
                border:
                  "1px solid #ddd",
                fontSize: "10px",
              }}

              labelFormatter={(label) => `Waktu: ${formatSumbuWaktu(label)}`}

              formatter={(
                value,
                name
              ) => [
                `${value} °C`,
                name,
              ]}

            />


            <Legend
              verticalAlign="top"
              align="right"
              height={25}
              wrapperStyle={{
                fontSize: "9px",
              }}
            />


            <Line
              type="monotone"
                connectNulls={false}
              dataKey="suhu_smooth"
              name="Suhu"
              stroke="#8bcf98"
              strokeWidth={1.8}
              dot={{ r: 2.2, fill: "#8bcf98", strokeWidth: 0 }}
              isAnimationActive={true}
                animationDuration={900}
              />

          </LineChart>

        </ResponsiveContainer>

      </div>

    );

  };


  // =====================================================
  // GRAFIK PH
  // =====================================================

  const renderPH = () => {

    return (

      <div className="chart-card">

        <div className="chart-header">

          <div>

            <h3>
              Grafik Monitoring pH
            </h3>

            <span className="green-text">
              pH Larutan
            </span>

          </div>

        </div>


        <ResponsiveContainer
          width="100%"
          height={300}
        >

          <LineChart
            data={smoothChartData}
            margin={{
              top: 5,
              right: 15,
              left: 0,
              bottom: 5,
            }}
          >

            <CartesianGrid
              strokeDasharray="5 5"
              stroke="#d7d7d7"
            />


            <XAxis
              dataKey="timestamp"
                type="number"
                scale="time"
                domain={["dataMin", "dataMax"]}
                tickFormatter={formatTanggalSumbu}
                interval="preserveStartEnd"
              tick={{
                fontSize: 9,
                fill: "#555",
              }}
              axisLine={{
                stroke: "#d5d5d5",
              }}
              tickLine={false}
              minTickGap={35}
            />


            <YAxis
              domain={["auto", "auto"]}
              tick={{
                fontSize: 9,
                fill: "#555",
              }}
              axisLine={false}
              tickLine={false}
            />


            <Tooltip
              contentStyle={{
                borderRadius: "8px",
                border:
                  "1px solid #ddd",
                fontSize: "10px",
              }}

              labelFormatter={(label) => `Waktu: ${formatSumbuWaktu(label)}`}

              formatter={(
                value,
                name
              ) => [
                value,
                name,
              ]}

            />


            <Legend
              verticalAlign="top"
              align="right"
              height={25}
              wrapperStyle={{
                fontSize: "9px",
              }}
            />


            <Line
              type="monotone"
                connectNulls={false}
              dataKey="ph_smooth"
              name="pH"
              stroke="#8b5cf6"
              strokeWidth={1.8}
              dot={{ r: 2.2, fill: "#8b5cf6", strokeWidth: 0 }}
              isAnimationActive={true}
                animationDuration={900}
              />

          </LineChart>

        </ResponsiveContainer>

      </div>

    );

  };


  // =====================================================
  // GRAFIK TINGGI AIR
  // =====================================================

  const renderTinggiAir = () => {

    return (

      <div className="chart-card">

        <div className="chart-header">

          <div>

            <h3>
              Grafik Tinggi Air
            </h3>

            <span className="green-text">
              Tinggi Air (cm)
            </span>

          </div>

        </div>


        <ResponsiveContainer
          width="100%"
          height={300}
        >

          <LineChart
            data={smoothChartData}
            margin={{
              top: 5,
              right: 15,
              left: 0,
              bottom: 5,
            }}
          >

            <CartesianGrid
              strokeDasharray="5 5"
              stroke="#d7d7d7"
            />


            <XAxis
              dataKey="timestamp"
                type="number"
                scale="time"
                domain={["dataMin", "dataMax"]}
                tickFormatter={formatTanggalSumbu}
                interval="preserveStartEnd"
              tick={{
                fontSize: 9,
                fill: "#555",
              }}
              axisLine={{
                stroke: "#d5d5d5",
              }}
              tickLine={false}
              minTickGap={35}
            />


            <YAxis
              tick={{
                fontSize: 9,
                fill: "#555",
              }}
              axisLine={false}
              tickLine={false}
            />


            <Tooltip
              contentStyle={{
                borderRadius: "8px",
                border:
                  "1px solid #ddd",
                fontSize: "10px",
              }}

              labelFormatter={(label) => `Waktu: ${formatSumbuWaktu(label)}`}

              formatter={(
                value,
                name
              ) => [
                `${value} cm`,
                name,
              ]}

            />


            <Legend
              verticalAlign="top"
              align="right"
              height={25}
              wrapperStyle={{
                fontSize: "9px",
              }}
            />


            <Line
              type="monotone"
                connectNulls={false}
              dataKey="tinggi_air_smooth"
              name="Tinggi Air"
              stroke="#f59e0b"
              strokeWidth={1.8}
              dot={{ r: 2.2, fill: "#f59e0b", strokeWidth: 0 }}
              isAnimationActive={true}
                animationDuration={900}
              />

          </LineChart>

        </ResponsiveContainer>

      </div>

    );

  };


  // =====================================================
  // TAMPILKAN GRAFIK
  // =====================================================

  const renderCharts = () => {

    if (
      appliedParameter === "TDS"
    ) {
      return renderTDS();
    }


    if (
      appliedParameter === "Suhu"
    ) {
      return renderSuhu();
    }


    if (
      appliedParameter === "pH"
    ) {
      return renderPH();
    }


    if (
      appliedParameter ===
      "Tinggi Air"
    ) {
      return renderTinggiAir();
    }


    return (

      <div className="all-charts">

        {renderTDS()}

        {renderSuhu()}

        {renderPH()}

        {renderTinggiAir()}

      </div>

    );

  };


  // =====================================================
  // RETURN
  // =====================================================

  return (

    <>

      <Navbar />


      <main className="container">


        {/* =================================================
            JUDUL
        ================================================= */}

        <div className="page-title">
          Grafik
        </div>


        {/* =================================================
            FILTER
        ================================================= */}

        <div className="filter">


          {/* BATCH */}

          <div className="filter-group">

            <label>
              Batch
            </label>

            <select
              value={selectedBatch}
              onChange={(e) =>
                filterByBatch(
                  e.target.value
                )
              }
            >

              <option value="" disabled>
                Pilih Batch
              </option>

              <option value="Semua">
                Semua Batch
              </option>


              {batches.map(
                (item, index) => (

                  <option
                    key={
                      `${item.batch}-${index}`
                    }
                    value={
                      item.batch
                    }
                  >
                    {item.batch}
                  </option>

                )
              )}

            </select>

          </div>


          {/* PARAMETER */}

          <div className="filter-group">

            <label>
              Parameter
            </label>

            <select
              value={parameter}
              onChange={(e) =>
                (setParameter(e.target.value), setHasSubmitted(false))
              }
            >

              <option value="" disabled>
                Pilih Parameter
              </option>

              <option value="Semua">
                Semua
              </option>

              <option value="TDS">
                TDS
              </option>

              <option value="Suhu">
                Suhu
              </option>

              <option value="pH">
                pH
              </option>

              <option value="Tinggi Air">
                Tinggi Air
              </option>

            </select>

          </div>


          {/* PERIODE */}

          <div className="period-info">

            <span>
              Periode
            </span>

            <strong>

              {!selectedBatch || selectedBatch ===
              "Semua"
                ? "Semua Data"
                : "30 Hari"}

            </strong>

          </div>


          {/* BUTTON */}

          <button
            onClick={
              handleTampilkanGrafik
            }
            disabled={
              loading || !selectedBatch || !parameter
            }
          >

            {loading
              ? "Memuat..."
              : "Tampilkan Grafik"}

          </button>

        </div>


        {/* =================================================
            INFO BATCH
        ================================================= */}

        {hasSubmitted && selectedBatch !==
          "Semua" && (

          <div className="batch-info">

            Menampilkan data
            <strong>
              {" "}
              {selectedBatch}
            </strong>
            {" "}
            dari tanggal tanam
            sampai maksimal
            <strong>
              {" 30 hari"}
            </strong>
            .

          </div>

        )}


        {/* =================================================
            LOADING
        ================================================= */}

        {loading && (

          <div className="loading-box">

            Mengambil data
            dari server...

          </div>

        )}


        {/* =================================================
            ERROR
        ================================================= */}

        {error && (

          <div className="error-box">

            {error}

          </div>

        )}


        {/* =================================================
            EMPTY
        ================================================= */}

        {hasSubmitted &&
          !loading &&
          !error &&
          dataGrafik.length ===
            0 && (

          <div className="empty-chart-card">

            Belum ada data
            monitoring.

          </div>

        )}


        {/* =================================================
            GRAFIK
        ================================================= */}

        {hasSubmitted &&
          !loading &&
          !error &&
          dataGrafik.length >
            0 && (

          <div className="charts-container">

            {renderCharts()}

          </div>

        )}

      </main>


      {/* =====================================================
          CSS
      ===================================================== */}

      <style>{`

        * {
          box-sizing: border-box;
        }


        body {

          margin: 0;

          background:
            #dfeae2;

          font-family:
            "Poppins",
            Arial,
            sans-serif;
        }


        /* =================================================
           CONTAINER
        ================================================= */

        .container {

          width: 100%;

          min-height: 100vh;

          padding:
            95px 28px 40px;

          background:
            #dfeae2;
        }


        /* =================================================
           JUDUL
        ================================================= */

        .page-title {

          display:
            inline-flex;

          align-items:
            center;

          height:
            48px;

          padding:
            0 20px;

          margin-bottom:
            18px;

          border:
            1px solid
            #7d8781;

          border-radius:
            25px;

          color:
            #263b35;

          font-size:
            16px;

          font-weight:
            500;

          background:
            rgba(
              255,
              255,
              255,
              0.12
            );
        }


        /* =================================================
           FILTER
        ================================================= */

        .filter {

          width: 100%;

          display:
            flex;

          align-items:
            flex-end;

          gap:
            12px;

          margin-bottom:
            15px;

          padding:
            15px 18px;

          background:
            #ffffff;

          border-radius:
            17px;

          box-shadow:
            0 3px 7px
            rgba(
              0,
              0,
              0,
              0.12
            );
        }


        .filter-group {

          display:
            flex;

          flex-direction:
            column;

          gap:
            5px;
        }


        .filter-group label {

          padding-left:
            5px;

          color:
            #7c8982;

          font-size:
            10px;
        }


        .filter select {

          width:
            180px;

          height:
            38px;

          padding:
            0 12px;

          border:
            1px solid
            #d7dfda;

          border-radius:
            9px;

          outline:
            none;

          background:
            #f9fbfa;

          color:
            #34443c;

          font-family:
            inherit;

          font-size:
            11px;

          cursor:
            pointer;
        }


        .filter select:focus {

          border-color:
            #65a978;
        }


        /* =================================================
           BUTTON
        ================================================= */

        .filter button {

          height:
            38px;

          padding:
            0 18px;

          border:
            none;

          border-radius:
            9px;

          background:
            #3e985c;

          color:
            #ffffff;

          font-family:
            inherit;

          font-size:
            11px;

          cursor:
            pointer;

          transition:
            0.2s;
        }


        .filter button:hover {

          background:
            #34834f;
        }


        .filter button:disabled {

          opacity:
            0.6;

          cursor:
            not-allowed;
        }


        /* =================================================
           PERIODE
        ================================================= */

        .period-info {

          height:
            38px;

          min-width:
            150px;

          display:
            flex;

          flex-direction:
            column;

          justify-content:
            center;

          padding:
            0 12px;

          border:
            1px solid
            #d7dfda;

          border-radius:
            9px;

          background:
            #f9fbfa;
        }


        .period-info span {

          color:
            #89958f;

          font-size:
            9px;
        }


        .period-info strong {

          color:
            #42534a;

          font-size:
            10px;

          font-weight:
            500;
        }


        /* =================================================
           INFO BATCH
        ================================================= */

        .batch-info {

          width:
            100%;

          margin-bottom:
            15px;

          padding:
            10px 15px;

          border-radius:
            11px;

          background:
            rgba(
              255,
              255,
              255,
              0.65
            );

          color:
            #74817b;

          font-size:
            10px;
        }


        .batch-info strong {

          color:
            #438e59;

          font-weight:
            600;
        }


        /* =================================================
           CHART CARD
        ================================================= */

        .chart-card {

          width:
            100%;

          height:
            355px;

          padding:
            13px 15px 7px;

          background:
            #ffffff;

          border-radius:
            17px;

          box-shadow:
            0 3px 7px
            rgba(
              0,
              0,
              0,
              0.16
            );

          overflow:
            hidden;
        }


        /* =================================================
           HEADER GRAFIK
        ================================================= */

        .chart-header {

          width:
            100%;

          height:
            40px;

          display:
            flex;

          align-items:
            flex-start;
        }


        .chart-header h3 {

          margin: 0;

          color:
            #263b35;

          font-size:
            14px;

          font-weight:
            600;
        }


        .chart-header span {

          display:
            block;

          margin-top:
            2px;

          color:
            #5f9f78;

          font-size:
            9px;
        }


        .green-text {

          color:
            #5f9f78;
        }


        /* =================================================
           SEMUA GRAFIK
        ================================================= */

        .all-charts {

          display:
            flex;

          flex-direction:
            column;

          gap:
            16px;
        }


        /* =================================================
           CHART
        ================================================= */

        .chart-card
        .recharts-cartesian-axis-tick-value {

          font-size:
            9px;
        }


        .chart-card
        .recharts-legend-item-text {

          font-size:
            9px;
        }


        .chart-card
        .recharts-tooltip-wrapper {

          font-size:
            10px;
        }


        /* =================================================
           EMPTY
        ================================================= */

        .empty-chart {

          width:
            100%;

          height:
            295px;

          display:
            flex;

          align-items:
            center;

          justify-content:
            center;

          color:
            #999;

          font-size:
            12px;
        }


        .empty-chart-card {

          width:
            100%;

          height:
            300px;

          display:
            flex;

          align-items:
            center;

          justify-content:
            center;

          background:
            #ffffff;

          border-radius:
            17px;

          box-shadow:
            0 3px 7px
            rgba(
              0,
              0,
              0,
              0.14
            );

          color:
            #999;

          font-size:
            12px;
        }


        /* =================================================
           LOADING / ERROR
        ================================================= */

        .loading-box,
        .error-box {

          width:
            100%;

          min-height:
            100px;

          display:
            flex;

          align-items:
            center;

          justify-content:
            center;

          margin-bottom:
            15px;

          border-radius:
            15px;

          background:
            #ffffff;

          box-shadow:
            0 3px 7px
            rgba(
              0,
              0,
              0,
              0.12
            );

          color:
            #66736d;

          font-size:
            11px;
        }


        .error-box {

          color:
            #d65d5d;
        }


        /* =================================================
           RESPONSIVE
        ================================================= */

        @media (max-width: 900px) {

          .filter {

            flex-wrap:
              wrap;
          }


          .filter-group,
          .filter select {

            width:
              100%;
          }


          .period-info {

            width:
              100%;
          }


          .filter button {

            width:
              100%;
          }

        }


        @media (max-width: 600px) {

          .container {

            padding:
              90px 12px 30px;
          }


          .chart-card {

            height:
              320px;
          }


          .chart-header {

            height:
              38px;
          }


          .chart-header h3 {

            font-size:
              13px;
          }

        }

      `}</style>

    </>
  );
}

export default Grafik;