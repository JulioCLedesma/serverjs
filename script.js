
// ==========================
// Config
// ==========================
const API = `${location.origin}`;

// Catálogos (deben reflejar los del servidor)
const NIVELES = ['Licenciatura','Especialidad','Maestría','Doctorado'];
const RELACIONES = ['Auxiliar de Enfermería','Enfermera General','Enfermera Especialista','Enfermera Jefe de Servicios'];
const AREAS = ['Adultos','Pediatrías','Quirófanos','Ginecología','Otros'];

// ==========================
// Helpers UI
// ==========================
const $ = (sel) => document.querySelector(sel);
const $tbody = $('#tbody');
const $empty = $('#empty');
const $toast = $('#toast');

const selects = {
    nivel: $('#nivel'),
    relacion: $('#relacion'),
    area: $('#area'),
    fNivel: $('#fNivel'),
    fRelacion: $('#fRelacion'),
    fArea: $('#fArea'),
};

function fillSelect($el, items, withAll=false){
    $el.innerHTML = '';
    if(withAll){ const op = document.createElement('option'); op.value=''; op.textContent='(Todos)'; $el.appendChild(op); }
    for(const it of items){
        const op = document.createElement('option');
        op.value = it;
        op.textContent = it;
        $el.appendChild(op);
    }
}

function toast(msg, type='info'){
    $toast.textContent = msg;
    $toast.className = 'toast show ' + (type==='error' ? 'error' : '');
    setTimeout(()=>{ $toast.classList.remove('show'); }, 2600);
}

function serializeForm(){
    return {
        id: $('#id').value || null,
        nombre: $('#nombre').value.trim(),
        cedula: $('#cedula').value.trim() || null,
        nivel_profesional: selects.nivel.value,
        relacion_laboral: selects.relacion.value,
        area: selects.area.value
    };
}

function setFormMode(mode, row=null){
    const isEdit = mode === 'edit';
    $('#formTitle').textContent = isEdit ? `Editar enfermera #${row?.id}` : 'Crear enfermera';
    $('#btnCancelEdit').style.display = isEdit ? 'inline-flex' : 'none';
    $('#btnSave').textContent = isEdit ? 'Guardar cambios' : 'Crear';
    if(isEdit && row){
        $('#id').value = row.id;
        $('#nombre').value = row.nombre;
        $('#cedula').value = row.cedula || '';
        selects.nivel.value = row.nivel_profesional;
        selects.relacion.value = row.relacion_laboral;
        selects.area.value = row.area;
    }else{
        $('#id').value = '';
        $('#form').reset();
        // reset selects a primer valor
        selects.nivel.value = NIVELES[0];
        selects.relacion.value = RELACIONES[0];
        selects.area.value = AREAS[0];
    }
}

function validateClientSide(payload){
    const errors = [];
    if(!payload.nombre || payload.nombre.length < 3) errors.push('Nombre mínimo 3 caracteres');
    if(!NIVELES.includes(payload.nivel_profesional)) errors.push('Nivel inválido');
    if(!RELACIONES.includes(payload.relacion_laboral)) errors.push('Relación inválida');
    if(!AREAS.includes(payload.area)) errors.push('Área inválida');
    return errors;
}

function rowTemplate(r){
    return `
        <tr>
          <td>${r.id}</td>
          <td>
            <div>${r.nombre}</div>
            <div class="muted small">Creada: ${r.created_at?.replace('T',' ') || ''}</div>
          </td>
          <td><span class="pill">${r.nivel_profesional}</span></td>
          <td><span class="pill">${r.relacion_laboral}</span></td>
          <td><span class="pill">${r.area}</span></td>
          <td>${r.cedula || '<span class="muted">—</span>'}</td>
          <td>
            <div class="table-actions right">
              <button class="btn" data-action="edit" data-id="${r.id}">Editar</button>
              <button class="btn danger" data-action="delete" data-id="${r.id}">Eliminar</button>
            </div>
          </td>
        </tr>
      `;
}

// ==========================
// Data / API
// ==========================
async function list(){
    const q = $('#q').value.trim();
    const nivel = selects.fNivel.value;
    const relacion = selects.fRelacion.value;
    const area = selects.fArea.value;

    const params = new URLSearchParams();
    if(q) params.set('q', q);
    if(nivel) params.set('nivel', nivel);
    if(relacion) params.set('relacion', relacion);
    if(area) params.set('area', area);

    const url = `${API}/enfermeras${params.toString() ? ('?' + params.toString()) : ''}`;
    const res = await fetch(url);
    if(!res.ok){
        toast('Error al consultar la lista', 'error');
        return;
    }
    const data = await res.json();
    renderList(data);
}

function renderList(rows){
    $tbody.innerHTML = rows.map(rowTemplate).join('');
    $empty.style.display = rows.length ? 'none' : 'block';
}

function shutdown() {
  console.log('Cerrando DB...');
  db.close(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);


async function create(payload){
    const res = await fetch(`${API}/enfermeras`, {
        method:'POST',
        headers:{ 'Content-Type':'application/json' },
        body: JSON.stringify(payload)
    });
    if(!res.ok){
        const e = await safeJson(res);
        throw new Error(e?.errors?.join(' • ') || e?.error || 'Error al crear');
    }
    return res.json();
}

async function update(id, payload){
    const res = await fetch(`${API}/enfermeras/${id}`, {
        method:'PUT',
        headers:{ 'Content-Type':'application/json' },
        body: JSON.stringify(payload)
    });
    if(!res.ok){
        const e = await safeJson(res);
        throw new Error(e?.errors?.join(' • ') || e?.error || 'Error al actualizar');
    }
    return res.json();
}

async function remove(id){
    const res = await fetch(`${API}/enfermeras/${id}`, { method:'DELETE' });
    if(res.status === 204) return true;
    const e = await safeJson(res);
    throw new Error(e?.error || 'Error al eliminar');
}

async function getOne(id){
    const res = await fetch(`${API}/enfermeras/${id}`);
    if(!res.ok){
        const e = await safeJson(res);
        throw new Error(e?.error || 'No encontrada');
    }
    return res.json();
}

async function safeJson(res){
    try{ return await res.json(); }catch{ return null; }
}

// ==========================
// Eventos
// ==========================
document.addEventListener('DOMContentLoaded', async ()=>{
    try {
    // Llenar selects
    fillSelect(selects.nivel, NIVELES);
    fillSelect(selects.relacion, RELACIONES);
    fillSelect(selects.area, AREAS);

    fillSelect(selects.fNivel, NIVELES, true);
    fillSelect(selects.fRelacion, RELACIONES, true);
    fillSelect(selects.fArea, AREAS, true);

    await list();
  } catch (err) {
    console.error('Error inicializando la UI:', err);
    toast('Error inicializando la app', 'error');
  }
});

$('#btnReload').addEventListener('click', list);
$('#btnClearFilters').addEventListener('click', ()=>{
    $('#q').value = '';
    selects.fNivel.value = '';
    selects.fRelacion.value = '';
    selects.fArea.value = '';
    list();
});

$('#q').addEventListener('input', debounce(list, 300));
selects.fNivel.addEventListener('change', list);
selects.fRelacion.addEventListener('change', list);
selects.fArea.addEventListener('change', list);

$('#btnReset').addEventListener('click', ()=> setFormMode('create'));
$('#btnCancelEdit').addEventListener('click', ()=> setFormMode('create'));

$('#form').addEventListener('submit', async (e)=>{
    e.preventDefault();
    const payload = serializeForm();
    const errors = validateClientSide(payload);
    if(errors.length){ toast(errors.join(' • '), 'error'); return; }

    try{
        if(payload.id){
            await update(payload.id, {
                nombre: payload.nombre,
                nivel_profesional: payload.nivel_profesional,
                relacion_laboral: payload.relacion_laboral,
                area: payload.area,
                cedula: payload.cedula
            });
            toast('Registro actualizado');
        }else{
            await create({
                nombre: payload.nombre,
                nivel_profesional: payload.nivel_profesional,
                relacion_laboral: payload.relacion_laboral,
                area: payload.area,
                cedula: payload.cedula
            });
            toast('Registro creado');
        }
        setFormMode('create');
        await list();
    }catch(err){
        toast(err.message, 'error');
    }
});

// Delegación de eventos para acciones de la tabla
$tbody.addEventListener('click', async (e)=>{
    const btn = e.target.closest('button[data-action]');
    if(!btn) return;
    const id = btn.getAttribute('data-id');
    const action = btn.getAttribute('data-action');

    if(action === 'edit'){
        try{
            const row = await getOne(id);
            setFormMode('edit', row);
        }catch(err){
            toast(err.message, 'error');
        }
    }else if(action === 'delete'){
        const ok = confirm(`¿Eliminar registro #${id}? Esta acción no se puede deshacer.`);
        if(!ok) return;
        try{
            await remove(id);
            toast('Eliminado');
            await list();
            // si estás editando el mismo, sal del modo edición
            if($('#id').value === id) setFormMode('create');
        }catch(err){
            toast(err.message, 'error');
        }
    }
});

// Util: debounce
function debounce(fn, ms){
    let t=null; 
    return (...args)=>{ clearTimeout(t); t=setTimeout(()=>fn(...args), ms); };
}

