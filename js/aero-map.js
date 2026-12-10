(function () {
  // ===== CONFIG: must match yawFromR in your MATLAB code =====
  // fake distance from CG to rear axle. idk how I got it but it's what makes the code know how to call the yaw that each run is defined by.
  // must stay this number but the actual yaw angle isn't important since we use turn radius rather than yaw angle.
  const LR = 5.174982375;   // meters

  // yaw (degrees) = atan(l_r / R). Straight line (R = Infinity) gives 0.
  function yawFromR(R) {
    return Math.atan(LR / R) * 180 / Math.PI;
  }

  // ===== Data (real if provided, otherwise demo) =====
  let data = window.AERO_DATA || [];
  let demo = false;
  if (!data.length) {
    demo = true;
    data = [];
    [0, 2, 4, 6, 8].forEach(y => [8, 12, 16, 20, 24].forEach(s => [10, 20, 30, 40, 50].forEach(h => {
      data.push({ yaw: y, speed: s, rh: h,
        cl: -(1.0 + 0.02 * s - 0.01 * h - 0.03 * y),
        cd: 0.6 + 0.004 * s + 0.003 * y + 0.002 * h });
    })));
  }

  const uniq = k => [...new Set(data.map(d => d[k]))].sort((a, b) => a - b);
  const Y = uniq("yaw"), S = uniq("speed"), H = uniq("rh");
  const lookup = {};
  data.forEach(d => { lookup[d.yaw + "|" + d.speed + "|" + d.rh] = d; });

  function locate(arr, v) {            // which cell v is in, and how far across it
    if (v <= arr[0]) return [0, 0];
    if (v >= arr[arr.length - 1]) return [arr.length - 2, 1];
    let i = 0;
    while (arr[i + 1] < v) i++;
    return [i, (v - arr[i]) / (arr[i + 1] - arr[i])];
  }
  function query(key, yaw, speed, rh) {   // trilinear interpolation
    const [i, ti] = locate(Y, yaw), [j, tj] = locate(S, speed), [k, tk] = locate(H, rh);
    let sum = 0;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) {
      const w = (a ? ti : 1 - ti) * (b ? tj : 1 - tj) * (c ? tk : 1 - tk);
      const p = lookup[Y[i + a] + "|" + S[j + b] + "|" + H[k + c]];
      sum += w * (p ? p[key] : NaN);
    }
    return sum;
  }
  const clamp = (v, arr) => Math.min(Math.max(v, arr[0]), arr[arr.length - 1]);

  // ===== 3D plots =====
  const dark = {
    paper_bgcolor: "rgba(0,0,0,0)", font: { color: "#1A1A1A" }, margin: { l: 0, r: 0, t: 40, b: 0 },
    scene: ["xaxis", "yaxis", "zaxis"].reduce((o, a, n) => {
      o[a] = { title: ["Yaw (deg)", "Speed (m/s)", "Ride height (mm)"][n], gridcolor: "#D6D2C8", zerolinecolor: "#D6D2C8" };
      return o;
    }, {})
  };
  function drawPlot(div, key, title) {
    Plotly.newPlot(div, [
      { type: "scatter3d", mode: "markers", name: "CFD runs",
        x: data.map(d => d.yaw), y: data.map(d => d.speed), z: data.map(d => d.rh),
        marker: { size: 4, color: data.map(d => d[key]), colorscale: "Viridis",
                  colorbar: { title: key === "cl" ? "Cl" : "Cd", thickness: 12 } } },
      { type: "scatter3d", mode: "markers", name: "Your point", x: [], y: [], z: [],
        marker: { size: 4, color: "#1A1A1A", symbol: "diamond", line: { color: "#FFFFFF", width: 1 } } },
    ], { ...dark, title: { text: title } }, { responsive: true });
  }
  drawPlot("plot-cl", "cl", "Lift coefficient (Cl)");
  drawPlot("plot-cd", "cd", "Drag coefficient (Cd)");

  // ===== Inputs and outputs =====
  const $ = id => document.getElementById(id);
  const num = id => { const t = $(id).value.trim(); return t === "" ? NaN : Number(t); };

  function update() {
    const V = num("in-V"), H0 = num("in-H");
    const rText = $("in-R").value.trim().toLowerCase();
    const R = (rText === "" || rText === "inf") ? Infinity : Number(rText);
    console.log("update ran:", V, H0, R);
    ["out-R", "out-V", "out-H", "out-cd", "out-cl"].forEach(id => $(id).value = "");
    $("aero-note").textContent = demo ? "Demo data shown. Replace js/aero-data.js with the real CFD results." : "";
    Plotly.restyle("plot-cl", { x: [[]], y: [[]], z: [[]] }, [1]);
    Plotly.restyle("plot-cd", { x: [[]], y: [[]], z: [[]] }, [1]);
    if (!(R > 0)) { $("aero-note").textContent = "Turn radius must be greater than 0. Leave it blank (or type inf) for a straight line."; return; }
    if (!(V > 0) || isNaN(H0)) return;

    const yaw = yawFromR(R);
    const yc = clamp(yaw, Y), vc = clamp(V, S), hc = clamp(H0, H);
    const cl = query("cl", yc, vc, hc), cd = query("cd", yc, vc, hc);

    $("out-R").value = isFinite(R) ? R : "\u221E";
    $("out-V").value = V; $("out-H").value = H0;
    $("out-cd").value = cd.toFixed(3); $("out-cl").value = cl.toFixed(3);

    const clamped = yc !== yaw || vc !== V || hc !== H0;
    $("aero-note").textContent = (demo ? "Demo data shown. " : "") +
      "Yaw (\u03B2) = " + yaw.toFixed(2) + "\u00B0." +
      (clamped ? " Input is outside the mapped range, so the nearest edge of the map was used." : "");
    [["plot-cl"], ["plot-cd"]].forEach(([id]) =>
      Plotly.restyle(id, { x: [[yc]], y: [[vc]], z: [[hc]] }, [1]));
  }
  ["in-R", "in-V", "in-H"].forEach(id => $(id).addEventListener("input", update));
  $("in-inch").addEventListener("input", () => {
    const v = num("in-inch");
    $("out-mm").value = isNaN(v) ? "" : (v * 25.4).toFixed(2);
  });
  update();
})();
