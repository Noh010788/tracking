const sql = require('mssql');

const EMPLOYEE_QUERY = `
IF OBJECT_ID('tempdb..#bank') IS NOT NULL DROP TABLE #bank;
select fr_dt, a.emp_no, a.acnt_no, a.bank_cd
  into #bank
  from hrp150 a
 where fr_dt in (select MAX(fr_dt) from hrp150 where emp_no = a.emp_no);

select TOP(1000) a.*
from (
    select a.*,
           work_year = convert(varchar(10),dbo.fnWorkYear_HJ(hire_dt,isnull(retr_dt,GETDATE()))/12)+' / '+convert(varchar(10),dbo.fnWorkYear_HJ(hire_dt,isnull(retr_dt,GETDATE()))%12),
           work_mon  = CAST(dbo.fnWorkMonth(a.hire_dt,isnull(a.retr_dt, getdate())) AS INTEGER)
       from (
                select co_cd=[dbo].[fcCompanyName_short](a.co_cd), a.emp_no, a.emp_nm, a.emp_nm4,
                       (case a.gender when 2 then 'MS' else 'MR' end) as gen_ty,
                       position = dbo.fcCodeName(a.pst),
                       dept_nm = dbo.fcDeptName2(a.dept_cd,getdate()),
                       duty_bc = dbo.fcCodeName(a.duty_bc),
                       pay_kd = dbo.fcCodeName(a.pay_kd),
                       stat_bc = (case when a.stat_bc like '%400' then 'Retire' else 'Working' end),
                       loc_cd= dbo.fcCodeName(a.loc_cd), a.hire_dt, a.retr_dt,
                       reg_no = a.id_no, bir_dt = a.birthday,
                       age = isnull(dbo.fnage_k(a.birthday,getdate()),''), a.email
                  from uv_staff a
                  left join hra150 c on a.emp_no = c.emp_no
                  left join (select emp_no,doc_bc from hra190 where doc_bc ='hra19001' group by emp_no,doc_bc) d on a.emp_no = d.emp_no
                  left join (select emp_no,doc_bc from hra190 where doc_bc ='hra19002' group by emp_no,doc_bc) e on a.emp_no = e.emp_no
                  left join (select emp_no,doc_bc from hra190 where doc_bc ='hra19003' group by emp_no,doc_bc) f on a.emp_no = f.emp_no
                 where 1=1
           ) a
        where 1=1
) a
left join #bank b on a.emp_no = b.emp_no
where 1=1`;

const FILTER_OPTIONS_QUERY = `
select distinct
  company = [dbo].[fcCompanyName_short](a.co_cd),
  department = dbo.fcDeptName2(a.dept_cd,getdate()),
  position = dbo.fcCodeName(a.pst),
  status = case when a.stat_bc like '%400' then 'Retire' else 'Working' end
from uv_staff a
where 1=1
order by company, position`;

function getConfig() {
  const server = process.env.SQL_SERVER_HOST;
  const user = process.env.SQL_SERVER_USER;
  const password = process.env.SQL_SERVER_PASSWORD;
  const database = process.env.SQL_SERVER_DATABASE;
  if (!server || !user || !password || !database) {
    const error = new Error('SQL Server sync is not configured');
    error.code = 'SQL_SYNC_NOT_CONFIGURED';
    throw error;
  }
  return {
    server,
    port: Number(process.env.SQL_SERVER_PORT || 1433),
    user,
    password,
    database,
    options: {
      encrypt: String(process.env.SQL_SERVER_ENCRYPT || 'false').toLowerCase() === 'true',
      trustServerCertificate: String(process.env.SQL_SERVER_TRUST_SERVER_CERTIFICATE || 'true').toLowerCase() === 'true',
    },
    pool: { max: 5, min: 0, idleTimeoutMillis: 30000 },
    requestTimeout: Number(process.env.SQL_SERVER_REQUEST_TIMEOUT || 30000),
  };
}

function normalizeEmployee(row) {
  const empNo = String(row.emp_no || '').trim();
  return {
    username: empNo,
    name: String(row.emp_nm || empNo).trim(),
    employeeName4: String(row.emp_nm4 || '').trim(),
    company: String(row.co_cd || '').trim(),
    email: String(row.email || '').trim(),
    department: String(row.dept_nm || '').trim(),
    position: String(row.position || '').trim(),
    status: String(row.stat_bc || '').trim(),
  };
}

function cleanFilter(value) {
  return String(value || '').trim().slice(0, 100);
}

function filterList(value) {
  const values = Array.isArray(value) ? value : (value ? [value] : []);
  return [...new Set(values.flatMap((item) => String(item).split(',')).map(cleanFilter).filter(Boolean))].slice(0, 100);
}

async function fetchEmployees(filters = {}) {
  const pool = await sql.connect(getConfig());
  try {
    const values = {
      companies: filterList(filters.company),
      departments: filterList(filters.department),
      positions: filterList(filters.position),
      statuses: filterList(filters.status),
      empNo: cleanFilter(filters.empNo),
      empNm: cleanFilter(filters.empNm),
    };
    const request = pool.request();
    request.input('empNo', sql.NVarChar(100), values.empNo ? `%${values.empNo}%` : '');
    request.input('empNm', sql.NVarChar(200), values.empNm ? `%${values.empNm}%` : '');
    const companyParams = values.companies.map((value, i) => { const key = `company${i}`; request.input(key, sql.NVarChar(100), value); return `@${key}`; });
    const departmentParams = values.departments.map((value, i) => { const key = `department${i}`; request.input(key, sql.NVarChar(200), value); return `@${key}`; });
    const positionParams = values.positions.map((value, i) => { const key = `position${i}`; request.input(key, sql.NVarChar(100), value); return `@${key}`; });
    const statusParams = values.statuses.map((value, i) => { const key = `status${i}`; request.input(key, sql.NVarChar(100), value); return `@${key}`; });
    const query = `${EMPLOYEE_QUERY}
  and (${companyParams.length ? `a.co_cd in (${companyParams.join(',')})` : '1=1'})
  and (${departmentParams.length ? `a.dept_nm in (${departmentParams.join(',')})` : '1=1'})
  and (${positionParams.length ? `a.position in (${positionParams.join(',')})` : '1=1'})
  and (${statusParams.length ? `a.stat_bc in (${statusParams.join(',')})` : '1=1'})
  and (@empNo = N'' or a.emp_no like @empNo)
  and (@empNm = N'' or a.emp_nm like @empNm)`;
    const result = await request.query(query);
    return result.recordset.map(normalizeEmployee).filter((row) => row.username);
  } finally {
    await pool.close();
  }
}

async function fetchFilterOptions() {
  const pool = await sql.connect(getConfig());
  try {
    const result = await pool.request().query(FILTER_OPTIONS_QUERY);
    const companies = [...new Set(result.recordset.map((row) => String(row.company || '').trim()).filter(Boolean))];
    const departments = [...new Set(result.recordset.map((row) => String(row.department || '').trim()).filter(Boolean))];
    const positions = [...new Set(result.recordset.map((row) => String(row.position || '').trim()).filter(Boolean))];
    const statuses = [...new Set(result.recordset.map((row) => String(row.status || '').trim()).filter(Boolean))];
    const departmentsByCompany = {};
    result.recordset.forEach((row) => {
      const company = String(row.company || '').trim();
      const department = String(row.department || '').trim();
      if (!company || !department) return;
      if (!departmentsByCompany[company]) departmentsByCompany[company] = [];
      if (!departmentsByCompany[company].includes(department)) departmentsByCompany[company].push(department);
    });
    Object.values(departmentsByCompany).forEach((items) => items.sort());
    return { companies, departments, departmentsByCompany, positions, statuses };
  } finally {
    await pool.close();
  }
}

module.exports = { EMPLOYEE_QUERY, FILTER_OPTIONS_QUERY, fetchEmployees, fetchFilterOptions, getConfig, normalizeEmployee };
