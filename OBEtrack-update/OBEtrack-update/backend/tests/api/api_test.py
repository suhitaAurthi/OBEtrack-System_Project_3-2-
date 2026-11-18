"""End-to-end API tests for OBEtrack (run against `php artisan serve`).

    php artisan migrate:fresh --seed
    php artisan serve
    python3 tests/api/api_test.py http://127.0.0.1:8000

Each check prints PASS/FAIL; the script exits non-zero if anything failed.
"""
import json, sys, urllib.request, urllib.error, uuid, io

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8000').rstrip('/')
failures = []

def req(method, path, body=None, token=None, raw=None, ctype='application/json'):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    r = urllib.request.Request(BASE + path, data=data, method=method)
    r.add_header('Accept', 'application/json')
    if data is not None: r.add_header('Content-Type', ctype)
    if token: r.add_header('Authorization', 'Bearer ' + token)
    try:
        with urllib.request.urlopen(r) as resp:
            txt = resp.read()
            return resp.status, (json.loads(txt) if txt[:1] in (b'{', b'[') else txt)
    except urllib.error.HTTPError as e:
        txt = e.read()
        try: return e.code, json.loads(txt)
        except Exception: return e.code, txt

def check(name, cond, detail=''):
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else f'  -> {detail}'))
    if not cond: failures.append(name)

def login(role, user, pw):
    s, b = req('POST', '/api/login', {'role': role, 'username': user, 'password': pw})
    assert s == 200, (role, user, s, b)
    return b['token'], b['user']

# ── auth ──────────────────────────────────────────────────────────────────
s, b = req('POST', '/api/login', {'role': 'Teacher', 'username': 'kamrul', 'password': 'wrong'})
check('wrong password is refused', s == 401, s)
s, b = req('POST', '/api/login', {'role': 'Student', 'username': 'kamrul', 'password': 'teacher123'})
check('a teacher cannot log in as a student', s == 401, s)
s, b = req('GET', '/api/bootstrap')
check('bootstrap needs a token', s == 401, s)
admin, au = login('Admin', 'admin', 'admin123')
check('admin login is the head', au['role'] == 'admin' and au['teacherId'] == 't0', au)
coord, cu = login('Coordinator', 'coordinator', 'coord123')
check('coordinator acts for the picked teacher', cu['teacherId'] == 't2', cu)
kamrul, _ = login('Teacher', 'kamrul', 'teacher123')
jashim, _ = login('Teacher', 'jashim', 'teacher123')
shirin, _ = login('Teacher', 'shirin', 'teacher123')
zaina, zu = login('Student', '2207021', 'student123')
check('student login carries the roll', zu['roll'] == '2207021', zu)

# ── bootstrap scoping ─────────────────────────────────────────────────────
s, tb = req('GET', '/api/bootstrap', token=kamrul)
check('teacher bootstrap', s == 200 and 'CSE3209|2K22' in tb['books'] and 'CSE3211|2K22' not in tb['books'], list(tb.get('books', {}))[:5])
check('teacher gets full marks of own course', len(tb['books']['CSE3209|2K22']['theory']['ct']['marks']) > 100)
check('teacher gets attendance of own courses only', all(x['offeringId'] in ('o1', 'o2', 'o3') for x in tb['sessions']) and len(tb['sessions']) > 50)
check('teacher sees only own feedback', all(f['teacherId'] == 't1' for f in tb['feedback']) and len(tb['feedback']) > 10)

s, sb = req('GET', '/api/bootstrap', token=zaina)
book = sb['books']['CSE3209|2K22']
check('student book is a student view', book.get('studentView') is True)
check('student sees only own marks', list(book['theory']['ct']['marks'].keys()) == ['2207021'], list(book['theory']['ct']['marks'].keys())[:3])
ct3_cols = book['theory']['ct']['alloc'][2][6:9] + book['theory']['ct']['alloc'][3][6:9]
check('unpublished CT 3 is hidden (no CO mapping either)', all(v == 0 for row in book['theory']['ct']['alloc'] for v in row[6:9]))
check('unpublished term final is hidden', all(v == 0 for row in book['theory']['secA']['alloc'] for v in row))
check('class aggregates come as stats', 'ct:0' in book['stats'] and book['stats']['ct:0']['avg'] is not None)
check('student attendance sheets carry only their own mark', all(set((x['records'] or {}).keys()) <= {'2207021'} for x in sb['sessions']))
check('students get no phone numbers', all('phone' not in f for f in sb['faculty']))
check('student sees own project marks only', list(sb['projectMarks'].get('p1', {}).keys()) == ['2207021'], sb['projectMarks'])
check('student sees own team info', list(sb['projectInfo'].keys()) == ['p1|7'], list(sb['projectInfo'].keys()))

# ── books: patch by path with part permissions ───────────────────────────
s, b = req('PATCH', '/api/books/CSE3209|2K22', {'sets': [[['published', 'ct:2'], True], [['theory', 'ct', 'marks', '2207021'], [5, 5, None, None, None, None, 10, None, None]]]}, token=kamrul)
check('theory teacher patches theory sheet', s == 200 and b['version'] >= 2, (s, b))
s, b = req('PATCH', '/api/books/CSE3209|2K22', {'sets': [[['theory', 'ct', 'total'], 40]]}, token=jashim)
check('lab-only teacher cannot change theory sheets', s == 403, (s, b))
s, b = req('PATCH', '/api/books/CSE3209|2K22', {'sets': [[['lab', 'quizMax'], 25]]}, token=jashim)
check('lab teacher changes the lab sheet', s == 200, (s, b))
s, b = req('PATCH', '/api/books/CSE3209|2K22', {'sets': [[['courseId'], 'X']]}, token=kamrul)
check('fixed book fields cannot change', s == 422, (s, b))
s, b = req('PATCH', '/api/books/CSE3211|2K22', {'sets': [[['threshold'], 50]]}, token=kamrul)
check('a teacher cannot touch another course', s == 403, (s, b))
s, b = req('PATCH', '/api/books/CSE3209|2K22', {'sets': [[['threshold'], 50]]}, token=zaina)
check('a student cannot change a book', s == 403, (s, b))
s, sb2 = req('GET', '/api/bootstrap', token=zaina)
b2 = sb2['books']['CSE3209|2K22']
check('newly published CT 3 reaches the student', any(v > 0 for row in b2['theory']['ct']['alloc'] for v in row[6:9]) and b2['theory']['ct']['marks']['2207021'][6] == 10)
s, b = req('PATCH', '/api/books/CSE3209|2K22', {'sets': [[['published', 'ct:2'], None], [['theory', 'ct', 'marks', '2207021'], None]]}, token=kamrul)
s, tb2 = req('GET', '/api/books/CSE3209|2K22', token=kamrul)
check('null removes a map entry', '2207021' not in tb2['book']['theory']['ct']['marks'] and 'ct:2' not in tb2['book']['published'])

# ── attendance + automatic alerts ─────────────────────────────────────────
import datetime
today = datetime.date.today()
# A student with a good record; mark them absent in new class days until they fall below 65%.
target = '2207011'
s, tb = req('GET', '/api/bootstrap', token=kamrul)
sessions_o1 = [x for x in tb['sessions'] if x['offeringId'] == 'o1' and x['group'] == 'A' and x['records']]
att = sum(1 for x in sessions_o1 if x['records'].get(target) in ('P', 'L'))
check('seeded attendance exists', len(sessions_o1) > 5, len(sessions_o1))
alerts_seen = []
period = 1
made = 0
for back in range(0, 8):
    day = today - datetime.timedelta(days=back)
    for period in (6, 7, 8, 9):
        s, b = req('POST', '/api/offerings/o1/class-sessions', {'group': 'A', 'date': day.isoformat(), 'period': period, 'length': 1, 'weight': 1, 'topic': 'test'}, token=kamrul)
        if s != 201: continue
        sid = b['session']['id']
        roster = [f'2207{n:03d}' for n in range(1, 61)]
        recs = {r: ('A' if r == target else 'P') for r in roster}
        s, b = req('PUT', f'/api/class-sessions/{sid}/attendance', {'records': recs}, token=kamrul)
        if s != 200: check('submit sheet', False, (s, b)); break
        made += 1
        if b['alerts']['warn'] or b['alerts']['risk']: alerts_seen.append(b['alerts'])
        s, nb = req('GET', '/api/notices', token=login('Student', target, 'student123')[0])
        if any(n['kind'] == 'attendance_risk' for n in nb['notices']): break
    else:
        continue
    break
s, nb = req('GET', '/api/notices', token=login('Student', target, 'student123')[0])
kinds = [n['kind'] for n in nb['notices']]
check('automatic warning below 65% reaches the student', 'attendance_warn' in kinds, (made, kinds))
check('automatic risk notice below 60% reaches the student', 'attendance_risk' in kinds, (made, kinds))
check('each level is announced once', kinds.count('attendance_warn') == 1 and kinds.count('attendance_risk') == 1, kinds)
check('notice tells how many classes are needed', any('Attend the next' in n['body'] for n in nb['notices']))
s, sb3 = req('GET', '/api/bootstrap', token=login('Student', target, 'student123')[0])
check('auto warnings show in the student warnings list', any(w['auto'] for w in sb3['warnings']))

s, b = req('PUT', f'/api/class-sessions/{sid}/attendance', {'records': {'2207099': 'P'}}, token=kamrul)
check('a roll not on the sheet is refused', s == 422, (s, b))
s, b = req('POST', '/api/offerings/o4/class-sessions', {'group': 'A', 'date': today.isoformat(), 'period': 9, 'length': 1, 'weight': 1}, token=kamrul)
check("a teacher can't add class days to another course", s == 403, s)
old = today - datetime.timedelta(days=20)
s, b = req('POST', '/api/offerings/o1/class-sessions', {'group': 'B', 'date': old.isoformat(), 'period': 9, 'length': 1, 'weight': 1}, token=kamrul)
check('class days outside the 7-day window are refused', s == 422, (s, b))
s, b = req('POST', '/api/offerings/o1/attendance-warnings', {'rolls': ['2207029', '9999999']}, token=kamrul)
check('manual warning to students', s == 201 and b['warning']['rolls'] == ['2207029'], (s, b))

# ── feedback ──────────────────────────────────────────────────────────────
fresh, _ = login('Student', '2207055', 'student123')
s, fb = req('GET', '/api/bootstrap', token=fresh)
key = '2207055|o4|t2'
ratings = {'clarity': 5, 'prepared': 4, 'engage': 4, 'fair': 3, 'outcomes': 5}
if key in fb['feedbackGiven']:
    check('feedback seed', True)
else:
    s, b = req('POST', '/api/feedback', {'offeringId': 'o4', 'teacherId': 't2', 'ratings': ratings, 'comment': 'Good'}, token=fresh)
    check('student gives feedback', s == 201, (s, b))
    s, b = req('POST', '/api/feedback', {'offeringId': 'o4', 'teacherId': 't2', 'ratings': ratings}, token=fresh)
    check('feedback only once per teacher and course', s == 409, (s, b))
s, b = req('POST', '/api/feedback', {'offeringId': 'o3', 'teacherId': 't1', 'ratings': ratings}, token=fresh)
check('feedback only for own courses', s == 403, (s, b))
s, b = req('POST', '/api/feedback', {'offeringId': 'o4', 'teacherId': 't2', 'ratings': ratings}, token=kamrul)
check('teachers cannot give feedback', s == 403, (s, b))

# ── projects ──────────────────────────────────────────────────────────────
# team 7 of p1 (2207019-021) is supervised by t2 (Shirin)
s, b = req('PUT', '/api/projects/p1/marks/2207021', {'marks': {'demo': 15}}, token=shirin)
check('supervisor marks a member', s == 200 and b['marks']['demo'] == 15, (s, b))
s, b = req('PUT', '/api/projects/p1/marks/2207021', {'marks': {'demo': 50}}, token=shirin)
check('a mark above the criterion is refused', s == 422, (s, b))
s, b = req('PUT', '/api/projects/p1/marks/2207021', {'marks': {'demo': 10}}, token=jashim)
check('only the team supervisor marks', s == 403, (s, b))
s, b = req('PUT', '/api/projects/p1/github', {'url': 'https://github.com/suhitaAurthi/OBEtrack-System_Project_3-2-'}, token=zaina)
check('member sets the GitHub link', s == 200, (s, b))
s, b = req('PUT', '/api/projects/p1/github', {'url': 'http://evil.example/x'}, token=zaina)
check('GitHub link must be a github.com repo', s == 422, (s, b))

boundary = uuid.uuid4().hex
pdf = b'%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'
body = (f'--{boundary}\r\nContent-Disposition: form-data; name="kind"\r\n\r\nproposal\r\n'
        f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="Team-07_Proposal.pdf"\r\nContent-Type: application/pdf\r\n\r\n').encode() + pdf + f'\r\n--{boundary}--\r\n'.encode()
s, b = req('POST', '/api/projects/p1/documents', raw=body, token=zaina, ctype=f'multipart/form-data; boundary={boundary}')
check('student uploads the proposal', s == 201 and b['document']['name'] == 'Team-07_Proposal.pdf' and len(b['document']['sha256']) == 64, (s, b))
doc_id = b.get('document', {}).get('id')
bad = (f'--{boundary}\r\nContent-Disposition: form-data; name="kind"\r\n\r\nreport\r\n'
       f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="x.exe"\r\nContent-Type: application/octet-stream\r\n\r\nMZ\x90\x00\r\n--{boundary}--\r\n').encode()
s, b = req('POST', '/api/projects/p1/documents', raw=bad, token=zaina, ctype=f'multipart/form-data; boundary={boundary}')
check('only PDF / Word uploads', s == 422, (s, b))
s, b = req('GET', f'/api/projects/documents/{doc_id}/link', token=shirin)
check('supervisor gets a signed link', s == 200 and 'signature=' in b['url'], (s, b))
url = b['url'].replace('http://localhost:8000', BASE).replace('http://127.0.0.1:8000', BASE)
with urllib.request.urlopen(url) as resp:
    got = resp.read()
check('signed link downloads the same file', got == pdf, len(got))
s, b = req('GET', f'/api/projects/documents/{doc_id}/link', token=jashim)
check('other teachers cannot open it', s == 403, s)
other, _ = login('Student', '2207030', 'student123')
s, b = req('GET', f'/api/projects/documents/{doc_id}/link', token=other)
check('other students cannot open it', s == 403, s)
try:
    urllib.request.urlopen(url.split('?')[0]); tampered = 200
except urllib.error.HTTPError as e: tampered = e.code
check('download without a signature is refused', tampered == 403, tampered)
s, sb4 = req('GET', '/api/bootstrap', token=shirin)
check('supervisor sees the uploaded document', any(d['id'] == doc_id for d in sb4['projectInfo']['p1|7']['documents']))

# ── offerings: coordinator proposes, head approves ────────────────────────
new = {'code': 'CSE 3218', 'title': 'Mobile Computing Laboratory', 'type': 'lab', 'courseId': 'CSE3217', 'batchId': '2K22', 'session': '2025-2026', 'year': 3, 'term': 2,
       'teacherIds': ['t3'], 'extraRolls': [], 'routine': [{'group': 'A1', 'day': 4, 'period': 7, 'length': 3}]}
s, b = req('POST', '/api/offerings', new, token=kamrul)
check('teachers cannot create offerings', s == 403, s)
s, b = req('POST', '/api/offerings', new, token=coord)
check('coordinator proposes an offering', s == 201 and b['offering']['status'] == 'proposed', (s, b))
oid = b['offering']['id']
s, b = req('POST', '/api/offerings', new, token=coord)
check('duplicate offering is refused', s == 422, (s, b))
s, b = req('POST', f'/api/offerings/{oid}/review', {'decision': 'changes'}, token=admin)
check('sending back needs a note', s == 422, (s, b))
s, b = req('POST', f'/api/offerings/{oid}/review', {'decision': 'approved'}, token=coord)
check('only the head approves', s == 403, s)
s, b = req('POST', f'/api/offerings/{oid}/review', {'decision': 'approved'}, token=admin)
check('head approves', s == 200 and b['offering']['status'] == 'approved', (s, b))
s, jb = req('GET', '/api/bootstrap', token=jashim)
check('teacher sees the approved course', any(o['id'] == oid and o['status'] == 'approved' for o in jb['offerings']))
s, b = req('DELETE', f'/api/offerings/{oid}', token=coord)
check('approved offerings cannot be deleted', s == 403, s)

# ── teachers + coordinator (head) ─────────────────────────────────────────
email = f'test{uuid.uuid4().hex[:6]}@cse.kuet.ac.bd'
s, b = req('POST', '/api/teachers', {'name': 'Test Teacher', 'email': email, 'designation': 'Lecturer'}, token=coord)
check('only the head adds teachers', s == 403, s)
s, b = req('POST', '/api/teachers', {'name': 'Test Teacher', 'email': email, 'designation': 'Lecturer'}, token=admin)
check('head adds a teacher', s == 201, (s, b))
tid, uname = b['teacher']['id'], b['teacher']['username']
t_new, _ = login('Teacher', uname, 'teacher123')
check('new teacher can log in', bool(t_new))
s, b = req('PUT', '/api/settings/coordinator', {'teacherId': tid}, token=admin)
check('head picks a new coordinator', s == 200, (s, b))
s, b = req('DELETE', f'/api/teachers/{tid}', token=admin)
check('head removes the teacher', s == 200 and b['coordinatorId'] is None, (s, b))
s, b = req('POST', '/api/login', {'role': 'Coordinator', 'username': 'coordinator', 'password': 'coord123'})
check('no coordinator → coordinator login explains why', s == 409, (s, b))
s, b = req('PUT', '/api/settings/coordinator', {'teacherId': 't2'}, token=admin)
s, b = req('DELETE', '/api/teachers/t0', token=admin)
check("the head can't be removed", s == 403, s)
s, b = req('GET', '/api/me', token=t_new)
check('removed teacher loses access', s == 401, s)

# ── push tokens ───────────────────────────────────────────────────────────
s, b = req('POST', '/api/push-tokens', {'token': 'ExponentPushToken[abc123XYZ]'}, token=zaina)
check('student registers a push token', s == 200, (s, b))
s, b = req('POST', '/api/push-tokens', {'token': 'not-a-token'}, token=zaina)
check('bad push tokens are refused', s == 422, s)

print(f'\n{len(failures)} failed' if failures else '\nALL PASSED')
sys.exit(1 if failures else 0)
