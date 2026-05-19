// panel_admin.js
//http://localhost:8000
const API_URL = "https://ccu-backend.onrender.com";

function getToken() {
  return localStorage.getItem("access_token");
}

function headers() {
  return {
    "Authorization": `Bearer ${getToken()}`,
    "Content-Type": "application/json"
  };
}

// ─────────────────────────────────────────────────────────────
// SECCIÓN 1 — PROMEDIOS
// ─────────────────────────────────────────────────────────────
let graficaPromedios = null;
let todasLasNotas = [];

async function cargarMateriasEnSelect() {
  try {
    const res = await fetch(`${API_URL}/materias/`, { headers: headers() });
    if (!res.ok) throw new Error("Error " + res.status);
    const materias = await res.json();

    const select = document.getElementById("materia");
    select.innerHTML = "";

    if (materias.length === 0) {
      select.innerHTML = `<option disabled selected>Sin materias registradas</option>`;
      return;
    }

    materias.forEach(m => {
      const opt = document.createElement("option");
      opt.value = m.id_materia;
      opt.textContent = m.nombre_materia;
      select.appendChild(opt);
    });

    cargarEventosMateria();

  } catch (error) {
    const select = document.getElementById("materia");
    select.innerHTML = `<option disabled selected>Error al cargar</option>`;
    console.error(error);
  }
}

async function cargarEventosMateria() {
  const id_materia = document.getElementById("materia").value;
  const estado = document.getElementById("estado-promedios");
  const tbody = document.getElementById("tabla-eventos-materia");

  estado.textContent = "Cargando...";
  estado.className = "status-msg";
  tbody.innerHTML = `<tr><td colspan="7" class="empty">Cargando...</td></tr>`;

  try {
    const [eventosRes, notasRes] = await Promise.all([
      fetch(`${API_URL}/eventos/`, { headers: headers() }),
      fetch(`${API_URL}/notas/`, { headers: headers() })
    ]);

    if (!eventosRes.ok) throw new Error("Error cargando eventos");
    if (!notasRes.ok) throw new Error("Error cargando notas");

    const eventos = await eventosRes.json();
    todasLasNotas = await notasRes.json();

    const eventosDeMat = eventos.filter(e => e.id_materia === id_materia);

    estado.textContent = "";

    if (eventosDeMat.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty"><div class="empty-icon">📅</div>No hay eventos para esta materia.</td></tr>`;
      return;
    }

    tbody.innerHTML = "";

    eventosDeMat.forEach(ev => {
      const notasEvento = todasLasNotas.filter(n => n.id_evento === ev.id_evento);
      const promedio = notasEvento.length
        ? (notasEvento.reduce((a, b) => a + b.nota_obtenida, 0) / notasEvento.length).toFixed(2)
        : "—";

      const fila = document.createElement("tr");
      fila.id = `fila-ev-${ev.id_evento}`;
      fila.innerHTML = `
        <td style="color:var(--muted2);font-size:0.8rem">${ev.id_evento}</td>
        <td><strong>${ev.titulo_evento}</strong></td>
        <td><span class="badge badge-blue">Corte ${ev.corte_evento}</span></td>
        <td>${ev.pond_evento}%</td>
        <td style="color:var(--muted2)">${ev.fecha_evento}</td>
        <td style="font-weight:600;color:${promedio !== '—' && promedio >= 3 ? 'var(--accent2)' : 'var(--warn)'}">${promedio}</td>
        <td>
          <button class="btn btn-toggle btn-sm" onclick="toggleNotasEvento('${ev.id_evento}')">
            👁 Ver notas
          </button>
        </td>
      `;
      tbody.appendChild(fila);
    });

  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className = "status-msg error";
  }
}

function toggleNotasEvento(id_evento) {
  const existente = document.getElementById(`detalle-ev-${id_evento}`);
  if (existente) {
    existente.remove();
    return;
  }

  document.querySelectorAll('[id^="detalle-ev-"]').forEach(e => e.remove());

  const notasEvento = todasLasNotas.filter(n => n.id_evento === id_evento);
  const fila = document.getElementById(`fila-ev-${id_evento}`);

  const detalleFila = document.createElement("tr");
  detalleFila.id = `detalle-ev-${id_evento}`;

  if (notasEvento.length === 0) {
    detalleFila.innerHTML = `
      <td colspan="7" style="background:var(--surface2);padding:16px;text-align:center;color:var(--muted)">
        No hay notas registradas para este evento.
      </td>
    `;
  } else {
    const promedio = (notasEvento.reduce((a, b) => a + b.nota_obtenida, 0) / notasEvento.length).toFixed(2);
    const canvasId = `grafica-ev-${id_evento}`;

    const filas = notasEvento.map(n => {
      const aprueba = n.nota_obtenida >= 3.0;
      return `
        <tr>
          <td style="color:var(--muted2)">#${n.id_estudiante}</td>
          <td style="font-weight:600;color:${aprueba ? 'var(--accent2)' : 'var(--warn)'}">
            ${n.nota_obtenida.toFixed(2)}
          </td>
          <td>
            <span class="pill ${aprueba ? 'pill-active' : 'pill-inactive'}">
              ${aprueba ? 'Aprueba' : 'Reprueba'}
            </span>
          </td>
        </tr>
      `;
    }).join('');

    detalleFila.innerHTML = `
      <td colspan="7" style="background:var(--surface2);padding:16px">
        <div style="margin-bottom:10px;font-size:0.75rem;font-weight:600;
                    text-transform:uppercase;letter-spacing:.06em;color:var(--muted)">
          Notas del evento — Promedio: <span style="color:var(--text)">${promedio}</span>
          &nbsp;·&nbsp; ${notasEvento.length} estudiante(s)
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID Estudiante</th>
                  <th>Nota</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>${filas}</tbody>
            </table>
          </div>
          <div style="position:relative;height:220px">
            <canvas id="${canvasId}"></canvas>
          </div>
        </div>
      </td>
    `;
  }

  fila.insertAdjacentElement("afterend", detalleFila);

  if (notasEvento.length > 0) {
    const canvasId = `grafica-ev-${id_evento}`;
    new Chart(document.getElementById(canvasId), {
      type: "bar",
      data: {
        labels: notasEvento.map(n => `#${n.id_estudiante}`),
        datasets: [{
          label: "Nota",
          data: notasEvento.map(n => n.nota_obtenida),
          backgroundColor: notasEvento.map(n => n.nota_obtenida >= 3 ? "#34d39955" : "#f8717155"),
          borderColor:     notasEvento.map(n => n.nota_obtenida >= 3 ? "#34d399"   : "#f87171"),
          borderWidth: 2,
          borderRadius: 6,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            min: 0, max: 5,
            grid: { color: "#1e2230" },
            ticks: { color: "#5a6380" }
          },
          x: {
            grid: { display: false },
            ticks: { color: "#5a6380" }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: { label: ctx => " Nota: " + ctx.parsed.y.toFixed(2) }
          }
        }
      }
    });
  }
}


// ... código existente de cargarPromedios() ...













// ─────────────────────────────────────────────────────────────
// SECCIÓN 2 — ESTUDIANTES
// ─────────────────────────────────────────────────────────────
async function cargarEstudiantes() {
  const estado = document.getElementById("estado-estudiantes");
  estado.textContent = "Cargando...";
  estado.className   = "status-msg";

  try {
    const res  = await fetch(`${API_URL}/estudiantes/`, { headers: headers() });
    if (!res.ok) throw new Error("Error " + res.status);
    const data = await res.json();

    // Stats
    const activos   = data.filter(e => e.estado_estudiante).length;
    const inactivos = data.length - activos;
    document.getElementById("stat-total").textContent    = data.length;
    document.getElementById("stat-activos").textContent  = activos;
    document.getElementById("stat-inactivos").textContent = inactivos;

    const tbody = document.getElementById("tabla-estudiantes");
    tbody.innerHTML = "";

    if (data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty"><div class="empty-icon">👥</div>No hay estudiantes registrados.</td></tr>`;
      return;
    }

    data.forEach(e => {
      const activo = e.estado_estudiante;
      const fila = document.createElement("tr");
      fila.innerHTML = `
        <td style="color:var(--muted2);font-size:0.8rem">#${e.id_estudiante}</td>
        <td><strong>${e.nombre_estudiante}</strong></td>
        <td style="color:var(--muted2)">${e.correo_usuario}</td>
        <td>
          <span class="pill ${activo ? 'pill-active' : 'pill-inactive'}">
            ${activo ? 'Activo' : 'Inactivo'}
          </span>
        </td>
        <td>
          <button class="btn btn-toggle btn-sm" onclick="cambiarEstado(${e.id_estudiante})">
            ${activo ? '⏸ Desactivar' : '▶ Activar'}
          </button>
        </td>
      `;
      tbody.appendChild(fila);
    });

    estado.textContent = "";

  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}

async function cambiarEstado(id_estudiante) {
  if (!confirm("¿Cambiar el estado de este estudiante?")) return;

  try {
    const res = await fetch(
      `${API_URL}/estudiantes/${id_estudiante}/estado`,
      { method: "PATCH", headers: headers() }
    );
    if (!res.ok) throw new Error("Error " + res.status);
    cargarEstudiantes();
  } catch (error) {
    const estado = document.getElementById("estado-estudiantes");
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}
// Crear estudiante
async function crearEstudiante() {
  const nombre   = document.getElementById("nuevo-nombre").value.trim();
  const correo   = document.getElementById("nuevo-correo").value.trim();
  const password = document.getElementById("nuevo-password").value.trim();
  const estado   = document.getElementById("estado-crear-estudiante");

  if (!nombre || !correo || !password) {
    estado.textContent = "⚠️ Completa todos los campos.";
    estado.className   = "status-msg error";
    return;
  }

  try {
    const res = await fetch(`${API_URL}/estudiantes/register`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ nombre, correo, password })
    });

    const data = await res.json();

    if (!res.ok) {
      estado.textContent = "⚠️ " + (data.message || "Error al crear estudiante.");
      estado.className   = "status-msg error";
      return;
    }

    estado.textContent = `✅ Estudiante "${data.nombre_estudiante}" creado correctamente.`;
    estado.className   = "status-msg ok";

    // Limpia el formulario y recarga la tabla
    document.getElementById("nuevo-nombre").value    = "";
    document.getElementById("nuevo-correo").value    = "";
    document.getElementById("nuevo-password").value  = "";
    cargarEstudiantes();

  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}

// ─────────────────────────────────────────────────────────────
// SECCIÓN 3 — EVENTOS
// ─────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────
// SECCIÓN EVENTOS — CRUD completo
// ─────────────────────────────────────────────────────────────

let eventosData = [];

async function cargarEventos() {
  const estado = document.getElementById("estado-eventos");
  estado.textContent = "Cargando...";
  estado.className   = "status-msg";

  try {
    const res  = await fetch(`${API_URL}/eventos/`, { headers: headers() });
    if (!res.ok) throw new Error("Error " + res.status);
    eventosData = await res.json();

    renderTablaEventos(eventosData);
    estado.textContent = "";

  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}

function renderTablaEventos(datos) {
  const tbody = document.getElementById("tabla-eventos");
  tbody.innerHTML = "";

  if (datos.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="empty"><div class="empty-icon">📅</div>No hay eventos registrados.</td></tr>`;
    return;
  }

  datos.forEach(e => {
    const activo = e.estado_evento;
    const fila = document.createElement("tr");
    fila.id = `fila-evento-${e.id_evento}`;
    fila.innerHTML = `
      <td style="color:var(--muted2);font-size:0.8rem">${e.id_evento}</td>
      <td><strong>${e.titulo_evento}</strong></td>
      <td style="color:var(--muted2)">${e.id_materia}</td>
      <td><span class="badge badge-blue">Corte ${e.corte_evento}</span></td>
      <td style="color:var(--muted2)">${e.fecha_evento}</td>
      <td>${e.pond_evento}%</td>
      <td>
        <span class="pill ${activo ? 'pill-active' : 'pill-inactive'}">
          ${activo ? 'Activo' : 'Inactivo'}
        </span>
      </td>
      <td style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <button class="btn btn-toggle btn-sm"
          onclick="mostrarEditorEvento('${e.id_evento}')">
          ✏️ Editar
        </button>
        <button class="btn btn-toggle btn-sm"
          onclick="cambiarEstadoEvento('${e.id_evento}')">
          ${activo ? '⏸ Desactivar' : '▶ Activar'}
        </button>
        <button class="btn btn-danger btn-sm"
          onclick="eliminarEvento('${e.id_evento}')">
          🗑️ Eliminar
        </button>
      </td>
    `;
    tbody.appendChild(fila);
  });
}

function filtrarEventos() {
  const q = document.getElementById("filtro-eventos").value.trim().toLowerCase();
  if (!q) {
    renderTablaEventos(eventosData);
    return;
  }
  const filtrados = eventosData.filter(e =>
    e.id_evento.toLowerCase().includes(q) ||
    e.titulo_evento.toLowerCase().includes(q) ||
    e.id_materia.toLowerCase().includes(q)
  );
  renderTablaEventos(filtrados);
}

// ── CREAR EVENTO ──
async function crearEvento() {
  const estado = document.getElementById("estado-crear-evento");

  const payload = {
    id_evento:       document.getElementById("ev-id").value.trim(),
    id_materia:      document.getElementById("ev-materia").value.trim(),
    titulo_evento:   document.getElementById("ev-titulo").value.trim(),
    desc_evento:     document.getElementById("ev-desc").value.trim(),
    fecha_evento:    document.getElementById("ev-fecha").value,
    prioridad_evento: parseInt(document.getElementById("ev-prioridad").value),
    pond_evento:     parseFloat(document.getElementById("ev-ponderacion").value),
    corte_evento:    parseInt(document.getElementById("ev-corte").value),
    estado_evento:   document.getElementById("ev-estado").value === "true",
  };

  if (!payload.id_evento || !payload.id_materia || !payload.titulo_evento ||
      !payload.desc_evento || !payload.fecha_evento ||
      isNaN(payload.prioridad_evento) || isNaN(payload.pond_evento) || isNaN(payload.corte_evento)) {
    estado.textContent = "⚠️ Completa todos los campos correctamente.";
    estado.className   = "status-msg error";
    return;
  }

  try {
    const res = await fetch(`${API_URL}/eventos/`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!res.ok) {
      estado.textContent = "⚠️ " + (data.message || "Error al crear el evento.");
      estado.className   = "status-msg error";
      return;
    }

    estado.textContent = `✅ Evento "${data.titulo_evento}" creado correctamente.`;
    estado.className   = "status-msg ok";
    ["ev-id","ev-materia","ev-titulo","ev-desc","ev-fecha","ev-prioridad","ev-ponderacion"].forEach(id => {
      document.getElementById(id).value = "";
    });
    cargarEventos();

  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}

// ── EDITOR INLINE ──
function mostrarEditorEvento(id_evento) {
  document.querySelectorAll(".editor-inline").forEach(e => e.remove());

  const evento = eventosData.find(e => e.id_evento === id_evento);
  if (!evento) return;

  const fila = document.getElementById(`fila-evento-${id_evento}`);
  const editorFila = document.createElement("tr");
  editorFila.className = "editor-inline";
  editorFila.innerHTML = `
    <td colspan="8" style="background:var(--surface2);padding:16px">
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-bottom:12px">
        <div>
          <label class="form-label">Título</label>
          <input type="text" id="edit-ev-titulo" value="${evento.titulo_evento}"
            style="width:100%;background:var(--surface);border:1px solid var(--border2);
                   border-radius:8px;padding:8px 12px;color:var(--text);font-family:'DM Sans',sans-serif;font-size:0.875rem">
        </div>
        <div>
          <label class="form-label">Descripción</label>
          <input type="text" id="edit-ev-desc" value="${evento.desc_evento}"
            style="width:100%;background:var(--surface);border:1px solid var(--border2);
                   border-radius:8px;padding:8px 12px;color:var(--text);font-family:'DM Sans',sans-serif;font-size:0.875rem">
        </div>
        <div>
          <label class="form-label">Fecha</label>
          <input type="date" id="edit-ev-fecha" value="${evento.fecha_evento}"
            style="width:100%;background:var(--surface);border:1px solid var(--border2);
                   border-radius:8px;padding:8px 12px;color:var(--text);font-family:'DM Sans',sans-serif;font-size:0.875rem">
        </div>
        <div>
          <label class="form-label">Prioridad</label>
          <input type="number" id="edit-ev-prioridad" value="${evento.prioridad_evento}" min="1"
            style="width:100%;background:var(--surface);border:1px solid var(--border2);
                   border-radius:8px;padding:8px 12px;color:var(--text);font-family:'DM Sans',sans-serif;font-size:0.875rem">
        </div>
        <div>
          <label class="form-label">Ponderación (%)</label>
          <input type="number" id="edit-ev-pond" value="${evento.pond_evento}" min="0" max="100" step="0.1"
            style="width:100%;background:var(--surface);border:1px solid var(--border2);
                   border-radius:8px;padding:8px 12px;color:var(--text);font-family:'DM Sans',sans-serif;font-size:0.875rem">
        </div>
        <div>
          <label class="form-label">Corte</label>
          <select id="edit-ev-corte"
            style="width:100%;background:var(--surface);border:1px solid var(--border2);border-radius:8px;padding:8px 12px;color:var(--text)">
            <option value="1" ${evento.corte_evento === 1 ? 'selected' : ''}>Corte 1</option>
            <option value="2" ${evento.corte_evento === 2 ? 'selected' : ''}>Corte 2</option>
            <option value="3" ${evento.corte_evento === 3 ? 'selected' : ''}>Corte 3</option>
          </select>
        </div>
      </div>
      <div style="display:flex;gap:8px;align-items:center">
        <button class="btn btn-primary btn-sm" onclick="guardarEdicionEvento('${id_evento}')">💾 Guardar</button>
        <button class="btn btn-toggle btn-sm" onclick="this.closest('tr').remove()">Cancelar</button>
        <span class="status-msg" id="estado-editar-evento-${id_evento}"></span>
      </div>
    </td>
  `;
  fila.insertAdjacentElement("afterend", editorFila);
}

async function guardarEdicionEvento(id_evento) {
  const estado = document.getElementById(`estado-editar-evento-${id_evento}`);

  const payload = {
    titulo_evento:    document.getElementById("edit-ev-titulo").value.trim(),
    desc_evento:      document.getElementById("edit-ev-desc").value.trim(),
    fecha_evento:     document.getElementById("edit-ev-fecha").value,
    prioridad_evento: parseInt(document.getElementById("edit-ev-prioridad").value),
    pond_evento:      parseFloat(document.getElementById("edit-ev-pond").value),
    corte_evento:     parseInt(document.getElementById("edit-ev-corte").value),
  };

  if (!payload.titulo_evento || !payload.desc_evento || !payload.fecha_evento ||
      isNaN(payload.prioridad_evento) || isNaN(payload.pond_evento) || isNaN(payload.corte_evento)) {
    estado.textContent = "⚠️ Todos los campos son obligatorios.";
    estado.className   = "status-msg error";
    return;
  }

  try {
    const res = await fetch(`${API_URL}/eventos/${id_evento}`, {
      method: "PUT",
      headers: headers(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!res.ok) {
      estado.textContent = "⚠️ " + (data.message || "Error al actualizar.");
      estado.className   = "status-msg error";
      return;
    }

    document.querySelectorAll(".editor-inline").forEach(e => e.remove());
    cargarEventos();

  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}

// ── CAMBIAR ESTADO ──
async function cambiarEstadoEvento(id_evento) {
  const estado = document.getElementById("estado-eventos");
  try {
    const res = await fetch(`${API_URL}/eventos/${id_evento}/estado`, {
      method: "PATCH",
      headers: headers()
    });
    if (!res.ok) throw new Error("Error " + res.status);
    cargarEventos();
  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}

// ── ELIMINAR EVENTO ──
async function eliminarEvento(id_evento) {
  if (!confirm(`¿Eliminar el evento "${id_evento}"? Esta acción también eliminará sus notas asociadas.`)) return;

  const estado = document.getElementById("estado-eventos");
  try {
    const res = await fetch(`${API_URL}/eventos/${id_evento}`, {
      method: "DELETE",
      headers: headers()
    });
    if (!res.ok) throw new Error("Error " + res.status);
    cargarEventos();
  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}



// ─────────────────────────────────────────────────────────────
// SECCIÓN 4 — BUGS
// ─────────────────────────────────────────────────────────────
async function cargarBugs() {
  const estado = document.getElementById("estado-bugs");
  estado.textContent = "Cargando...";
  estado.className   = "status-msg";

  try {
    const res  = await fetch(`${API_URL}/bugs`, { headers: headers() });
    if (!res.ok) throw new Error("Error " + res.status);
    const data = await res.json();

    const tbody = document.getElementById("tabla-bugs");
    tbody.innerHTML = "";

    if (data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty"><div class="empty-icon">🐛</div>No hay reportes de bugs.</td></tr>`;
      return;
    }

    data.forEach(b => {
      const resuelto = b.estado === "resuelto";
      const fila = document.createElement("tr");
      fila.innerHTML = `
        <td style="color:var(--muted2);font-size:0.8rem">#${b.id_bug}</td>
        <td>${b.reportado_por}</td>
        <td style="max-width:240px;color:var(--muted2)">${b.descripcion}</td>
        <td style="color:var(--muted2)">${b.fecha}</td>
        <td>
          <span class="pill ${resuelto ? 'pill-resolved' : 'pill-pending'}">
            ${resuelto ? 'Resuelto' : 'Pendiente'}
          </span>
        </td>
        <td>
          ${!resuelto
            ? `<button class="btn btn-toggle btn-sm" onclick="resolverBug('${b.id_bug}')">✅ Marcar resuelto</button>`
            : '<span style="color:var(--muted);font-size:0.8rem">—</span>'}
        </td>
      `;
      tbody.appendChild(fila);
    });

    estado.textContent = "";

  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}

async function resolverBug(id_bug) {
  try {
    const res = await fetch(`${API_URL}/bugs/${id_bug}/resolver`, {
      method: "PATCH",
      headers: headers()
    });
    if (!res.ok) throw new Error("Error " + res.status);
    cargarBugs();
  } catch (error) {
    const estado = document.getElementById("estado-bugs");
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}


// ─────────────────────────────────────────────────────────────
// SECCIÓN 5 — ANUNCIOS
// ─────────────────────────────────────────────────────────────
async function cargarAnuncios() {
  const estado = document.getElementById("estado-anuncios");
  estado.textContent = "Cargando...";
  estado.className   = "status-msg";

  try {
    const res  = await fetch(`${API_URL}/anuncios`, { headers: headers() });
    if (!res.ok) throw new Error("Error " + res.status);
    const data = await res.json();

    const contenedor = document.getElementById("lista-anuncios");
    contenedor.innerHTML = "";

    if (data.length === 0) {
      contenedor.innerHTML = `<div class="empty"><div class="empty-icon">📢</div>No hay anuncios publicados.</div>`;
      return;
    }

    data.forEach(a => {
      const div = document.createElement("div");
      div.className = "anuncio-card";
      div.innerHTML = `
        <div class="anuncio-info">
          <h4>${a.titulo}</h4>
          <p>${a.contenido}</p>
          <div class="anuncio-meta">${a.fecha}</div>
        </div>
        <button class="btn btn-danger btn-sm" onclick="eliminarAnuncio('${a.id_anuncio}')">🗑️ Eliminar</button>
      `;
      contenedor.appendChild(div);
    });

    estado.textContent = "";

  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}

async function crearAnuncio() {
  const titulo    = document.getElementById("anuncio-titulo").value.trim();
  const contenido = document.getElementById("anuncio-contenido").value.trim();
  const estado    = document.getElementById("estado-crear-anuncio");

  if (!titulo || !contenido) {
    estado.textContent = "⚠️ Completa el título y el contenido.";
    estado.className   = "status-msg error";
    return;
  }

  try {
    const res = await fetch(`${API_URL}/anuncios`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ titulo, contenido })
    });
    if (!res.ok) throw new Error("Error " + res.status);

    document.getElementById("anuncio-titulo").value    = "";
    document.getElementById("anuncio-contenido").value = "";
    estado.textContent = "✅ Anuncio publicado.";
    estado.className   = "status-msg ok";
    cargarAnuncios();

  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}

async function eliminarAnuncio(id_anuncio) {
  if (!confirm("¿Seguro que quieres eliminar este anuncio?")) return;

  try {
    const res = await fetch(`${API_URL}/anuncios/${id_anuncio}`, {
      method: "DELETE",
      headers: headers()
    });
    if (!res.ok) throw new Error("Error " + res.status);
    cargarAnuncios();
  } catch (error) {
    const estado = document.getElementById("estado-anuncios");
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}
// ─────────────────────────────────────────────────────────────
// SECCIÓN 6 — NOTAS
// ─────────────────────────────────────────────────────────────

let notasData = [];

async function cargarNotas() {
  const estado = document.getElementById("estado-notas");
  estado.textContent = "Cargando...";
  estado.className   = "status-msg";

  try {
    const res  = await fetch(`${API_URL}/notas/`, { headers: headers() });
    if (!res.ok) throw new Error("Error " + res.status);
    notasData = await res.json();

    renderTablaNotas(notasData);
    estado.textContent = "";

  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}

function renderTablaNotas(datos) {
  const tbody = document.getElementById("tabla-notas");
  tbody.innerHTML = "";

  if (datos.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="empty"><div class="empty-icon">📝</div>No hay notas registradas.</td></tr>`;
    return;
  }

  datos.forEach(n => {
    const aprueba = n.nota_obtenida >= 3.0;
    const fila = document.createElement("tr");
    fila.id = `fila-nota-${n.id_evento}-${n.id_estudiante}`;
    fila.innerHTML = `
      <td style="color:var(--muted2);font-size:0.8rem">${n.id_evento}</td>
      <td style="color:var(--muted2);font-size:0.8rem">#${n.id_estudiante}</td>
      <td>
        <span class="pill ${aprueba ? 'pill-active' : 'pill-inactive'}">
          ${n.nota_obtenida.toFixed(2)}
        </span>
      </td>
      <td style="display:flex;gap:8px;align-items:center">
        <button class="btn btn-toggle btn-sm"
          onclick="mostrarEditorNota('${n.id_evento}', ${n.id_estudiante}, ${n.nota_obtenida})">
          ✏️ Editar
        </button>
        <button class="btn btn-danger btn-sm"
          onclick="eliminarNota('${n.id_evento}', ${n.id_estudiante})">
          🗑️ Eliminar
        </button>
      </td>
    `;
    tbody.appendChild(fila);
  });
}

function filtrarNotas() {
  const q = document.getElementById("filtro-notas").value.trim().toLowerCase();
  if (!q) {
    renderTablaNotas(notasData);
    return;
  }
  const filtradas = notasData.filter(n =>
    n.id_evento.toLowerCase().includes(q) ||
    String(n.id_estudiante).includes(q)
  );
  renderTablaNotas(filtradas);
}

// ── CREAR NOTA ──
async function crearNota() {
  const id_evento     = document.getElementById("nota-id-evento").value.trim();
  const id_estudiante = parseInt(document.getElementById("nota-id-estudiante").value.trim());
  const nota_obtenida = parseFloat(document.getElementById("nota-valor").value);
  const estado        = document.getElementById("estado-crear-nota");

  if (!id_evento || isNaN(id_estudiante) || isNaN(nota_obtenida)) {
    estado.textContent = "⚠️ Completa todos los campos correctamente.";
    estado.className   = "status-msg error";
    return;
  }
  if (nota_obtenida < 0 || nota_obtenida > 5) {
    estado.textContent = "⚠️ La nota debe estar entre 0.0 y 5.0.";
    estado.className   = "status-msg error";
    return;
  }

  try {
    const res = await fetch(`${API_URL}/notas/`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ id_evento, id_estudiante, nota_obtenida })
    });
    const data = await res.json();

    if (!res.ok) {
      estado.textContent = "⚠️ " + (data.message || "Error al crear la nota.");
      estado.className   = "status-msg error";
      return;
    }

    estado.textContent = `✅ Nota registrada correctamente (${nota_obtenida.toFixed(2)}).`;
    estado.className   = "status-msg ok";
    document.getElementById("nota-id-evento").value      = "";
    document.getElementById("nota-id-estudiante").value  = "";
    document.getElementById("nota-valor").value          = "";
    cargarNotas();

  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}

// ── EDITAR NOTA ──
function mostrarEditorNota(id_evento, id_estudiante, nota_actual) {
  // Cierra cualquier editor abierto previamente
  document.querySelectorAll(".editor-inline").forEach(e => e.remove());

  const fila = document.getElementById(`fila-nota-${id_evento}-${id_estudiante}`);
  const editorFila = document.createElement("tr");
  editorFila.className = "editor-inline";
  editorFila.innerHTML = `
    <td colspan="4" style="background:var(--surface2);padding:14px 16px">
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <span style="font-size:0.8rem;color:var(--muted2)">
          Editando nota de estudiante <strong>#${id_estudiante}</strong> en evento <strong>${id_evento}</strong>
        </span>
        <input type="number" id="input-editar-nota" min="0" max="5" step="0.1"
          value="${nota_actual}"
          style="width:100px;background:var(--surface);border:1px solid var(--border2);
                 border-radius:8px;padding:6px 10px;color:var(--text);font-family:'DM Sans',sans-serif;font-size:0.875rem">
        <button class="btn btn-primary btn-sm"
          onclick="guardarEdicionNota('${id_evento}', ${id_estudiante})">
          💾 Guardar
        </button>
        <button class="btn btn-toggle btn-sm"
          onclick="this.closest('tr').remove()">
          Cancelar
        </button>
        <span class="status-msg" id="estado-editar-nota-${id_evento}-${id_estudiante}"></span>
      </div>
    </td>
  `;
  fila.insertAdjacentElement("afterend", editorFila);
  document.getElementById("input-editar-nota").focus();
}

async function guardarEdicionNota(id_evento, id_estudiante) {
  const nueva_nota = parseFloat(document.getElementById("input-editar-nota").value);
  const estado     = document.getElementById(`estado-editar-nota-${id_evento}-${id_estudiante}`);

  if (isNaN(nueva_nota) || nueva_nota < 0 || nueva_nota > 5) {
    estado.textContent = "⚠️ Nota inválida (0.0 – 5.0).";
    estado.className   = "status-msg error";
    return;
  }

  try {
    const res = await fetch(`${API_URL}/notas/${id_evento}/${id_estudiante}`, {
      method: "PUT",
      headers: headers(),
      body: JSON.stringify({ nota_obtenida: nueva_nota })
    });
    const data = await res.json();

    if (!res.ok) {
      estado.textContent = "⚠️ " + (data.message || "Error al actualizar.");
      estado.className   = "status-msg error";
      return;
    }

    document.querySelectorAll(".editor-inline").forEach(e => e.remove());
    cargarNotas();

  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}

// ── ELIMINAR NOTA ──
async function eliminarNota(id_evento, id_estudiante) {
  if (!confirm(`¿Eliminar la nota del estudiante #${id_estudiante} en el evento ${id_evento}?`)) return;

  const estado = document.getElementById("estado-notas");
  try {
    const res = await fetch(`${API_URL}/notas/${id_evento}/${id_estudiante}`, {
      method: "DELETE",
      headers: headers()
    });
    if (!res.ok) throw new Error("Error " + res.status);
    cargarNotas();

  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}
// ─────────────────────────────────────────────────────────────
// SECCIÓN MATERIAS — CRUD completo
// ─────────────────────────────────────────────────────────────

let materiasData = [];

async function cargarMaterias() {
  const estado = document.getElementById("estado-materias");
  estado.textContent = "Cargando...";
  estado.className   = "status-msg";

  try {
    const res = await fetch(`${API_URL}/materias/`, { headers: headers() });
    if (!res.ok) throw new Error("Error " + res.status);
    materiasData = await res.json();

    // Stats
    const activas   = materiasData.filter(m => m.estado_materia).length;
    const inactivas = materiasData.length - activas;
    document.getElementById("stat-mat-total").textContent    = materiasData.length;
    document.getElementById("stat-mat-activas").textContent  = activas;
    document.getElementById("stat-mat-inactivas").textContent = inactivas;

    renderTablaMaterias(materiasData);
    estado.textContent = "";

  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}

function renderTablaMaterias(datos) {
  const tbody = document.getElementById("tabla-materias");
  tbody.innerHTML = "";

  if (datos.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty"><div class="empty-icon">📚</div>No hay materias registradas.</td></tr>`;
    return;
  }

  datos.forEach(m => {
    const activa = m.estado_materia;
    const fila = document.createElement("tr");
    fila.id = `fila-materia-${m.id_materia}`;
    fila.innerHTML = `
      <td style="color:var(--muted2);font-size:0.8rem">${m.id_materia}</td>
      <td><strong>${m.nombre_materia}</strong></td>
      <td style="color:var(--muted2)">${m.profesor_materia}</td>
      <td style="color:var(--muted2);text-align:center">${m.credito_materia}</td>
      <td style="color:var(--muted2);text-align:center">Sem. ${m.semestre_materia}</td>
      <td>
        <span class="pill ${activa ? 'pill-active' : 'pill-inactive'}">
          ${activa ? 'Activa' : 'Inactiva'}
        </span>
      </td>
      <td style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <button class="btn btn-toggle btn-sm"
          onclick="mostrarEditorMateria('${m.id_materia}')">
          ✏️ Editar
        </button>
        <button class="btn btn-toggle btn-sm"
          onclick="cambiarEstadoMateria('${m.id_materia}')">
          ${activa ? '⏸ Desactivar' : '▶ Activar'}
        </button>
        <button class="btn btn-danger btn-sm"
          onclick="eliminarMateria('${m.id_materia}')">
          🗑️ Eliminar
        </button>
      </td>
    `;
    tbody.appendChild(fila);
  });
}

function filtrarMaterias() {
  const q = document.getElementById("filtro-materias").value.trim().toLowerCase();
  if (!q) {
    renderTablaMaterias(materiasData);
    return;
  }
  const filtradas = materiasData.filter(m =>
    m.id_materia.toLowerCase().includes(q) ||
    m.nombre_materia.toLowerCase().includes(q) ||
    m.profesor_materia.toLowerCase().includes(q)
  );
  renderTablaMaterias(filtradas);
}

// ── CREAR MATERIA ──
async function crearMateria() {
  const estado = document.getElementById("estado-crear-materia");

  const payload = {
    id_materia:       document.getElementById("mat-id").value.trim(),
    id_estudiante:    parseInt(document.getElementById("mat-estudiante").value.trim()),
    nombre_materia:   document.getElementById("mat-nombre").value.trim(),
    profesor_materia: document.getElementById("mat-profesor").value.trim(),
    credito_materia:  parseFloat(document.getElementById("mat-creditos").value),
    semestre_materia: parseInt(document.getElementById("mat-semestre").value),
    estado_materia:   document.getElementById("mat-estado").value === "true",
  };

  if (!payload.id_materia || isNaN(payload.id_estudiante) || !payload.nombre_materia ||
      !payload.profesor_materia || isNaN(payload.credito_materia) || isNaN(payload.semestre_materia)) {
    estado.textContent = "⚠️ Completa todos los campos correctamente.";
    estado.className   = "status-msg error";
    return;
  }

  try {
    const res = await fetch(`${API_URL}/materias/`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!res.ok) {
      estado.textContent = "⚠️ " + (data.message || "Error al crear la materia.");
      estado.className   = "status-msg error";
      return;
    }

    estado.textContent = `✅ Materia "${data.nombre_materia}" creada correctamente.`;
    estado.className   = "status-msg ok";
    ["mat-id","mat-estudiante","mat-nombre","mat-profesor","mat-creditos","mat-semestre"].forEach(id => {
      document.getElementById(id).value = "";
    });
    cargarMaterias();

  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}

// ── EDITOR INLINE ──
function mostrarEditorMateria(id_materia) {
  document.querySelectorAll(".editor-inline").forEach(e => e.remove());

  const materia = materiasData.find(m => m.id_materia === id_materia);
  if (!materia) return;

  const inputStyle = `width:100%;background:var(--surface);border:1px solid var(--border2);
    border-radius:8px;padding:8px 12px;color:var(--text);
    font-family:'DM Sans',sans-serif;font-size:0.875rem;outline:none`;

  const fila = document.getElementById(`fila-materia-${id_materia}`);
  const editorFila = document.createElement("tr");
  editorFila.className = "editor-inline";
  editorFila.innerHTML = `
    <td colspan="7" style="background:var(--surface2);padding:16px">
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-bottom:12px">
        <div>
          <label class="form-label">Nombre</label>
          <input type="text" id="edit-mat-nombre" value="${materia.nombre_materia}" style="${inputStyle}">
        </div>
        <div>
          <label class="form-label">Profesor</label>
          <input type="text" id="edit-mat-profesor" value="${materia.profesor_materia}" style="${inputStyle}">
        </div>
        <div>
          <label class="form-label">Créditos</label>
          <input type="number" id="edit-mat-creditos" value="${materia.credito_materia}" min="0.5" step="0.5" style="${inputStyle}">
        </div>
        <div>
          <label class="form-label">Semestre</label>
          <input type="number" id="edit-mat-semestre" value="${materia.semestre_materia}" min="1" style="${inputStyle}">
        </div>
        <div>
          <label class="form-label">Estado</label>
          <select id="edit-mat-estado"
            style="width:100%;background:var(--surface);border:1px solid var(--border2);border-radius:8px;padding:8px 12px;color:var(--text)">
            <option value="true"  ${materia.estado_materia ? 'selected' : ''}>Activa</option>
            <option value="false" ${!materia.estado_materia ? 'selected' : ''}>Inactiva</option>
          </select>
        </div>
      </div>
      <div style="display:flex;gap:8px;align-items:center">
        <button class="btn btn-primary btn-sm" onclick="guardarEdicionMateria('${id_materia}')">💾 Guardar</button>
        <button class="btn btn-toggle btn-sm" onclick="this.closest('tr').remove()">Cancelar</button>
        <span class="status-msg" id="estado-editar-materia-${id_materia}"></span>
      </div>
    </td>
  `;
  fila.insertAdjacentElement("afterend", editorFila);
}

async function guardarEdicionMateria(id_materia) {
  const estado = document.getElementById(`estado-editar-materia-${id_materia}`);

  const payload = {
    nombre_materia:   document.getElementById("edit-mat-nombre").value.trim(),
    profesor_materia: document.getElementById("edit-mat-profesor").value.trim(),
    credito_materia:  parseFloat(document.getElementById("edit-mat-creditos").value),
    semestre_materia: parseInt(document.getElementById("edit-mat-semestre").value),
    estado_materia:   document.getElementById("edit-mat-estado").value === "true",
  };

  if (!payload.nombre_materia || !payload.profesor_materia ||
      isNaN(payload.credito_materia) || isNaN(payload.semestre_materia)) {
    estado.textContent = "⚠️ Todos los campos son obligatorios.";
    estado.className   = "status-msg error";
    return;
  }

  try {
    const res = await fetch(`${API_URL}/materias/${id_materia}`, {
      method: "PUT",
      headers: headers(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!res.ok) {
      estado.textContent = "⚠️ " + (data.message || "Error al actualizar.");
      estado.className   = "status-msg error";
      return;
    }

    document.querySelectorAll(".editor-inline").forEach(e => e.remove());
    cargarMaterias();

  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}

// ── CAMBIAR ESTADO ──
async function cambiarEstadoMateria(id_materia) {
  const estado = document.getElementById("estado-materias");
  try {
    const res = await fetch(`${API_URL}/materias/${id_materia}/estado`, {
      method: "PATCH",
      headers: headers()
    });
    if (!res.ok) throw new Error("Error " + res.status);
    cargarMaterias();
  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}

// ── ELIMINAR MATERIA ──
async function eliminarMateria(id_materia) {
  if (!confirm(`¿Eliminar la materia "${id_materia}"? Esta acción también eliminará sus eventos y metas asociadas.`)) return;

  const estado = document.getElementById("estado-materias");
  try {
    const res = await fetch(`${API_URL}/materias/${id_materia}`, {
      method: "DELETE",
      headers: headers()
    });
    if (!res.ok) throw new Error("Error " + res.status);
    cargarMaterias();
  } catch (error) {
    estado.textContent = "⚠️ " + error.message;
    estado.className   = "status-msg error";
  }
}


// Carga inicial
cargarMateriasEnSelect();
