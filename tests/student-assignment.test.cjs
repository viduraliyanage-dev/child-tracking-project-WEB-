const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function compile(file, mocks = {}) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInThisContext(`(function(exports,require){${source}\n})`)(exports, name => mocks[name] || require(name));
  return exports;
}

const records = compile('lib/records.ts');
const assignment = compile('lib/student-assignment.ts');
const routes = [
  { id: 'RT-A', name: 'Morning', driverId: 'DRV-A' },
  { id: 'RT-B', name: 'Afternoon', driverId: 'DRV-B' },
];
const drivers = [{ id: 'DRV-A', name: 'First driver' }, { id: 'DRV-B', name: 'Second driver' }];
const student = {
  id: 'STU-001', name: 'Asha', age: 4, className: 'Nursery', parentName: 'Parent', parentEmail: 'parent@example.com',
  routeId: 'RT-A', driverId: 'DRV-A', parentUid: 'parent-uid', accessStatus: 'active', status: 'waiting', absentUntil: 10000,
};

function nodes(node) {
  if (Array.isArray(node)) return node.flatMap(nodes);
  if (!node || typeof node !== 'object') return [];
  return [node, ...nodes(node.props?.children)];
}
function text(node) {
  if (Array.isArray(node)) return node.map(text).join('');
  if (typeof node === 'string') return node;
  return node && typeof node === 'object' ? text(node.props?.children) : '';
}

function harness(options = {}) {
  const state = [], effects = [], writes = [], reads = [];
  let cursor = 0, pushId = 0, studentSnapshot;
  const storedStudents = { ...options.students };
  const snapshots = {
    routes: Object.fromEntries((options.routes || routes).map((route, index) => [`route-key-${index}`, route])),
    drivers: Object.fromEntries((options.drivers || drivers).map((driver, index) => [`driver-key-${index}`, driver])),
  };
  const { ManagementPage } = compile('components/management-page.tsx', {
    react: {
      useState: initial => {
        const index = cursor++;
        if (!(index in state)) state[index] = initial;
        return [state[index], value => { state[index] = typeof value === 'function' ? value(state[index]) : value; }];
      },
      useEffect: effect => effects.push(effect),
    },
    './dashboard-shell': { DashboardShell: 'dashboard' },
    './use-firebase-data': { useFirebaseData: () => ({ routes: options.cachedRoutes || routes, drivers: options.cachedDrivers || drivers }) },
    '@/lib/firebase': { database: {}, auth: { currentUser: { uid: 'admin' } } },
    '@/components/icons': { Users: 'users', Bus: 'bus', Route: 'route', Trash2: 'trash' },
    './icons': { Users: 'users', Bus: 'bus', Route: 'route', Trash2: 'trash' },
    '@/lib/records': records,
    '@/lib/student-assignment': assignment,
    'firebase/database': {
      ref: (_, location) => location,
      onValue: (_, callback) => { studentSnapshot = callback; callback({ val: () => storedStudents }); return () => {}; },
      get: async location => {
        reads.push(location);
        if (options.readError) throw new Error('Could not read the current assignments');
        return { val: () => snapshots[location] };
      },
      push: location => `${location}/new-key-${++pushId}`,
      set: async (location, value) => {
        writes.push({ location, value: { ...value } });
        storedStudents[location.split('/')[1]] = { ...value };
        studentSnapshot({ val: () => storedStudents });
      },
    },
  });
  const render = () => { cursor = 0; return ManagementPage({ type: 'students' }); };
  render(); effects[0]();
  return {
    writes, reads, render,
    save: async (fields = {}, { edit = false, multiple = false } = {}) => {
      const button = nodes(render()).find(node => node.type === 'button' && text(node) === (edit ? 'Edit' : '+ Add student'));
      assert.ok(button, 'student action is available');
      button.props.onClick();
      let editor = nodes(render()).find(node => typeof node.props?.save === 'function');
      if (multiple) { editor.props.setMultiple(true); editor = nodes(render()).find(node => typeof node.props?.save === 'function'); }
      const form = new FormData();
      for (const [key, value] of Object.entries({ name: 'Asha', age: '4', className: 'Nursery', parentName: 'Parent', parentEmail: 'parent@example.com', routeId: 'RT-A', ...fields })) form.set(key, value);
      await editor.props.save(form);
    },
  };
}

test('a selected route assigns its explicit driver, including over a conflicting driver-side link', () => {
  assert.equal(assignment.studentDriverId('RT-A', routes, drivers), 'DRV-A');
  assert.equal(assignment.studentDriverId('RT-A', routes, [{ id: 'DRV-A' }, { id: 'DRV-B', routeId: 'RT-A' }]), 'DRV-A');
});

test('a single driver-side route assignment also resolves for student saves', () => {
  assert.equal(assignment.studentDriverId('RT-A', [{ id: 'RT-A' }], [{ id: 'DRV-B', routeId: 'RT-A' }]), 'DRV-B');
});

test('no route or no assigned driver leaves the student unassigned', () => {
  assert.equal(assignment.studentDriverId('', routes, drivers), '');
  assert.equal(assignment.studentDriverId('RT-A', [{ id: 'RT-A' }], drivers), '');
});

test('missing routes, deleted drivers, and ambiguous route links cannot assign the wrong driver', () => {
  assert.throws(() => assignment.studentDriverId('deleted-route', routes, drivers), /route is no longer available/);
  assert.throws(() => assignment.studentDriverId('RT-A', routes, []), /driver assigned to this route is no longer available/);
  assert.throws(() => assignment.studentDriverId('RT-A', [{ id: 'RT-A' }], drivers.map(driver => ({ ...driver, routeId: 'RT-A' }))), /More than one driver/);
});

test('adding a student persists the current driver even when the form has stale cached assignments', async () => {
  const h = harness({ cachedRoutes: [{ id: 'RT-A', driverId: 'old-driver' }], cachedDrivers: [{ id: 'old-driver' }] });
  await h.save();
  assert.deepEqual(h.reads.sort(), ['drivers', 'routes']);
  assert.equal(h.writes.length, 1);
  assert.equal(h.writes[0].value.driverId, 'DRV-A');
  assert.equal(h.writes[0].value.routeId, 'RT-A');
  assert.equal(h.writes[0].value.accessStatus, 'pending');
  assert.equal(h.writes[0].value.age, 4);
});

test('both children in a multiple-child save receive the same route and driver', async () => {
  const h = harness();
  await h.save({ secondName: 'Nimal', secondAge: '3', secondClassName: 'Playgroup' }, { multiple: true });
  assert.equal(h.writes.length, 2);
  assert.deepEqual(h.writes.map(write => write.value.driverId), ['DRV-A', 'DRV-A']);
  assert.deepEqual(h.writes.map(write => write.value.routeId), ['RT-A', 'RT-A']);
  assert.deepEqual(h.writes.map(write => write.value.name), ['Asha', 'Nimal']);
  assert.notEqual(h.writes[0].location, h.writes[1].location);
});

test('editing a student to a different route replaces the old driver and preserves parent access', async () => {
  const h = harness({ students: { actualStudentKey: student } });
  await h.save({ routeId: 'RT-B' }, { edit: true });
  const { location, value } = h.writes[0];
  assert.equal(location, 'students/actualStudentKey');
  assert.equal(value.id, student.id);
  assert.equal(value.driverId, 'DRV-B');
  assert.equal(value.parentUid, student.parentUid);
  assert.equal(value.accessStatus, 'active');
  assert.equal(value.absentUntil, student.absentUntil);
  assert.equal(value.firebaseKey, undefined);
});

test('saving an existing student with a missing driver repairs the assignment', async () => {
  const h = harness({ students: { actualStudentKey: { ...student, driverId: '' } } });
  await h.save({}, { edit: true });
  assert.equal(h.writes[0].value.driverId, 'DRV-A');
  assert.match(text(h.render()), /Driver: First driver/);
});

test('removing a route or selecting one without a driver clears a previous driver assignment', async () => {
  const removed = harness({ students: { actualStudentKey: student } });
  await removed.save({ routeId: '' }, { edit: true });
  assert.equal(removed.writes[0].value.driverId, '');
  assert.deepEqual(removed.reads, []);
  const unassigned = harness({ routes: [{ id: 'RT-A' }], students: { actualStudentKey: student } });
  await unassigned.save({}, { edit: true });
  assert.equal(unassigned.writes[0].value.driverId, '');
});

test('assignment read failures leave the form open and do not write a partially assigned student', async () => {
  const h = harness({ readError: true });
  await h.save();
  assert.equal(h.writes.length, 0);
  assert.match(text(h.render()), /Could not read the current assignments/);
  assert.ok(nodes(h.render()).some(node => typeof node.props?.save === 'function'));
});
