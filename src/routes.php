<?php

function handle_public_routes($pdo, $method, $path)
{
    if ($path === '/health') {
        send_json(['ok' => true, 'service' => 'carequest-php']);
    }

    if ($method === 'POST' && $path === '/auth/signup') {
        $input = request_json();
        $username = trim((string) ($input['username'] ?? ''));
        $password = (string) ($input['password'] ?? '');
        $displayName = trim((string) ($input['displayName'] ?? $username));
        $birthDate = trim((string) ($input['birthDate'] ?? ''));
        $avatar = trim((string) ($input['avatar'] ?? '🌸'));

        if ($username === '' || $password === '') send_error('Username and password are required.', 422);
        if (strlen($password) < 6) send_error('Password must be at least 6 characters.', 422);

        $existing = $pdo->prepare('SELECT id FROM users WHERE username = :username LIMIT 1');
        $existing->execute([':username' => $username]);
        if ($existing->fetch()) send_error('Username already exists.', 409);

        $insert = $pdo->prepare('INSERT INTO users (username, password_hash, display_name, birth_date, avatar, bio, joined_at, created_at, updated_at) VALUES (:username, :password_hash, :display_name, :birth_date, :avatar, :bio, :joined_at, :created_at, :updated_at)');
        $insert->execute([
            ':username' => $username,
            ':password_hash' => password_hash($password, PASSWORD_DEFAULT),
            ':display_name' => $displayName !== '' ? $displayName : $username,
            ':birth_date' => $birthDate !== '' ? $birthDate : null,
            ':avatar' => $avatar !== '' ? $avatar : '🌸',
            ':bio' => '',
            ':joined_at' => now_iso(),
            ':created_at' => now_iso(),
            ':updated_at' => now_iso(),
        ]);

        $userId = (int) $pdo->lastInsertId();
        seed_default_habits($pdo, $userId);

        $fetch = $pdo->prepare('SELECT * FROM users WHERE id = :id');
        $fetch->execute([':id' => $userId]);

        send_json([
            'ok' => true,
            'sessionId' => create_session($pdo, $userId),
            'user' => user_out($fetch->fetch() ?: []),
        ]);
    }

    if ($method === 'POST' && $path === '/auth/login') {
        $input = request_json();
        $username = trim((string) ($input['username'] ?? ''));
        $password = (string) ($input['password'] ?? '');

        if ($username === '' || $password === '') send_error('Please enter both username and password.', 422);

        $stmt = $pdo->prepare('SELECT * FROM users WHERE username = :username LIMIT 1');
        $stmt->execute([':username' => $username]);
        $user = $stmt->fetch();
        if (!$user || !password_verify($password, (string) $user['password_hash'])) send_error('Invalid username or password.', 401);

        send_json([
            'ok' => true,
            'sessionId' => create_session($pdo, (int) $user['id']),
            'user' => user_out($user),
        ]);
    }

    if ($method === 'POST' && $path === '/auth/logout') {
        clear_session($pdo);
        send_json(['ok' => true]);
    }

    return false;
}

function handle_private_routes($pdo, $method, $path, $user)
{
    $userId = (int) $user['id'];

    if ($method === 'GET' && $path === '/auth/me') send_json(['ok' => true, 'user' => user_out($user)]);

    if ($method === 'PATCH' && $path === '/auth/me') {
        $input = request_json();
        $displayName = trim((string) ($input['displayName'] ?? $user['display_name']));
        $avatar = trim((string) ($input['avatar'] ?? $user['avatar']));
        $bio = trim((string) ($input['bio'] ?? $user['bio']));

        $update = $pdo->prepare('UPDATE users SET display_name = :display_name, avatar = :avatar, bio = :bio, updated_at = :updated_at WHERE id = :id');
        $update->execute([
            ':display_name' => $displayName !== '' ? $displayName : (string) $user['username'],
            ':avatar' => $avatar !== '' ? $avatar : '🌸',
            ':bio' => $bio,
            ':updated_at' => now_iso(),
            ':id' => $userId,
        ]);

        $fetch = $pdo->prepare('SELECT * FROM users WHERE id = :id');
        $fetch->execute([':id' => $userId]);
        send_json(['ok' => true, 'user' => user_out((array) $fetch->fetch())]);
    }

    if ($method === 'POST' && $path === '/auth/clear-data') {
        $del = $pdo->prepare('DELETE FROM users WHERE id = :id');
        $del->execute([':id' => $userId]);
        send_json(['ok' => true]);
    }

    if ($method === 'GET' && $path === '/tasks') {
        $stmt = $pdo->prepare('SELECT id, title, done FROM tasks WHERE user_id = :user_id ORDER BY id DESC');
        $stmt->execute([':user_id' => $userId]);
        $tasks = array_map(static fn(array $row): array => ['id' => (int) $row['id'], 'title' => (string) $row['title'], 'done' => (bool) $row['done']], $stmt->fetchAll());
        send_json(['ok' => true, 'tasks' => $tasks]);
    }

    if ($method === 'POST' && $path === '/tasks') {
        $title = trim((string) (request_json()['title'] ?? ''));
        if ($title === '') send_error('Task title is required.', 422);
        $stmt = $pdo->prepare('INSERT INTO tasks (user_id, title, done, done_at, created_at, updated_at) VALUES (:user_id, :title, 0, NULL, :created_at, :updated_at)');
        $stmt->execute([':user_id' => $userId, ':title' => $title, ':created_at' => now_iso(), ':updated_at' => now_iso()]);
        send_json(['ok' => true, 'id' => (int) $pdo->lastInsertId()], 201);
    }

    if (preg_match('#^/tasks/(\d+)$#', $path, $m) === 1) {
        $id = (int) $m[1];
        if ($method === 'PATCH') {
            $done = !empty(request_json()['done']) ? 1 : 0;
            $stmt = $pdo->prepare('UPDATE tasks SET done = :done, done_at = :done_at, updated_at = :updated_at WHERE id = :id AND user_id = :user_id');
            $stmt->execute([':done' => $done, ':done_at' => $done ? now_iso() : null, ':updated_at' => now_iso(), ':id' => $id, ':user_id' => $userId]);
            send_json(['ok' => true]);
        }
        if ($method === 'DELETE') {
            $stmt = $pdo->prepare('DELETE FROM tasks WHERE id = :id AND user_id = :user_id');
            $stmt->execute([':id' => $id, ':user_id' => $userId]);
            send_json(['ok' => true]);
        }
    }

    if ($method === 'GET' && $path === '/moods') {
        $limit = max(1, min(30, (int) ($_GET['limit'] ?? 7)));
        $stmt = $pdo->prepare('SELECT id, mood, note, created_at FROM moods WHERE user_id = :user_id ORDER BY id DESC LIMIT :lim');
        $stmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
        $stmt->bindValue(':lim', $limit, PDO::PARAM_INT);
        $stmt->execute();
        send_json(['ok' => true, 'moods' => $stmt->fetchAll()]);
    }

    if ($method === 'POST' && $path === '/moods') {
        $input = request_json();
        $mood = trim((string) ($input['mood'] ?? ''));
        if ($mood === '') send_error('Mood is required.', 422);
        $stmt = $pdo->prepare('INSERT INTO moods (user_id, mood, note, created_at) VALUES (:user_id, :mood, :note, :created_at)');
        $stmt->execute([':user_id' => $userId, ':mood' => $mood, ':note' => trim((string) ($input['note'] ?? '')), ':created_at' => now_iso()]);
        send_json(['ok' => true], 201);
    }

    if ($method === 'GET' && $path === '/journal') {
        $limit = max(1, min(50, (int) ($_GET['limit'] ?? 10)));
        $stmt = $pdo->prepare('SELECT id, content, created_at FROM journal_entries WHERE user_id = :user_id ORDER BY id DESC LIMIT :lim');
        $stmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
        $stmt->bindValue(':lim', $limit, PDO::PARAM_INT);
        $stmt->execute();
        send_json(['ok' => true, 'entries' => $stmt->fetchAll()]);
    }

    if ($method === 'POST' && $path === '/journal') {
        $content = trim((string) (request_json()['content'] ?? ''));
        if ($content === '') send_error('Content is required.', 422);
        $stmt = $pdo->prepare('INSERT INTO journal_entries (user_id, content, created_at) VALUES (:user_id, :content, :created_at)');
        $stmt->execute([':user_id' => $userId, ':content' => $content, ':created_at' => now_iso()]);
        send_json(['ok' => true], 201);
    }

    if ($method === 'GET' && $path === '/habits') {
        seed_default_habits($pdo, $userId);
        $today = today_iso();
        $stmt = $pdo->prepare('SELECT id, name, streak, last_logged_date FROM habits WHERE user_id = :user_id ORDER BY id ASC');
        $stmt->execute([':user_id' => $userId]);
        $habits = array_map(static fn(array $row): array => ['id' => (int) $row['id'], 'name' => (string) $row['name'], 'streak' => (int) $row['streak'], 'doneToday' => ((string) ($row['last_logged_date'] ?? '') === $today)], $stmt->fetchAll());
        send_json(['ok' => true, 'habits' => $habits]);
    }

    if (preg_match('#^/habits/(\d+)/log$#', $path, $m) === 1) {
        $id = (int) $m[1];
        $today = today_iso();
        $yesterday = yesterday_iso();
        $stmt = $pdo->prepare('SELECT id, streak, last_logged_date, name FROM habits WHERE id = :id AND user_id = :user_id LIMIT 1');
        $stmt->execute([':id' => $id, ':user_id' => $userId]);
        $habit = $stmt->fetch();
        if (!$habit) send_error('Habit not found.', 404);

        if ($method === 'POST') {
            $last = (string) ($habit['last_logged_date'] ?? '');
            $loggedToday = $last !== $today;
            $streak = (int) $habit['streak'];
            if ($loggedToday && $last === $yesterday) $streak += 1;
            elseif ($loggedToday) $streak = 1;

            if ($loggedToday) {
                $update = $pdo->prepare('UPDATE habits SET streak = :streak, last_logged_date = :last_logged_date, updated_at = :updated_at WHERE id = :id AND user_id = :user_id');
                $update->execute([':streak' => $streak, ':last_logged_date' => $today, ':updated_at' => now_iso(), ':id' => $id, ':user_id' => $userId]);
            }

            send_json(['ok' => true, 'loggedToday' => $loggedToday, 'habit' => ['id' => $id, 'name' => (string) $habit['name'], 'streak' => $loggedToday ? $streak : (int) $habit['streak'], 'doneToday' => true]]);
        }

        if ($method === 'DELETE') {
            $last = (string) ($habit['last_logged_date'] ?? '');
            if ($last !== $today) {
                send_json(['ok' => true, 'unloggedToday' => false, 'habit' => ['id' => $id, 'name' => (string) $habit['name'], 'streak' => (int) $habit['streak'], 'doneToday' => false]]);
            }

            $current = (int) $habit['streak'];
            $newStreak = max(0, $current - 1);
            $newLast = $newStreak > 0 ? $yesterday : null;

            $update = $pdo->prepare('UPDATE habits SET streak = :streak, last_logged_date = :last_logged_date, updated_at = :updated_at WHERE id = :id AND user_id = :user_id');
            $update->execute([':streak' => $newStreak, ':last_logged_date' => $newLast, ':updated_at' => now_iso(), ':id' => $id, ':user_id' => $userId]);

            send_json(['ok' => true, 'unloggedToday' => true, 'habit' => ['id' => $id, 'name' => (string) $habit['name'], 'streak' => $newStreak, 'doneToday' => false]]);
        }
    }

    if ($method === 'GET' && $path === '/goals') {
        $stmt = $pdo->prepare('SELECT id, title, category, deadline, progress, completed FROM goals WHERE user_id = :user_id ORDER BY id DESC');
        $stmt->execute([':user_id' => $userId]);
        send_json(['ok' => true, 'goals' => $stmt->fetchAll()]);
    }

    if ($method === 'POST' && $path === '/goals') {
        $input = request_json();
        $title = trim((string) ($input['title'] ?? ''));
        if ($title === '') send_error('Goal title is required.', 422);
        $stmt = $pdo->prepare('INSERT INTO goals (user_id, title, category, deadline, progress, completed, created_at, updated_at) VALUES (:user_id, :title, :category, :deadline, 0, 0, :created_at, :updated_at)');
        $stmt->execute([
            ':user_id' => $userId,
            ':title' => $title,
            ':category' => trim((string) ($input['category'] ?? 'General')) ?: 'General',
            ':deadline' => trim((string) ($input['deadline'] ?? '')) ?: null,
            ':created_at' => now_iso(),
            ':updated_at' => now_iso(),
        ]);
        send_json(['ok' => true, 'id' => (int) $pdo->lastInsertId()], 201);
    }

    if (preg_match('#^/goals/(\d+)$#', $path, $m) === 1) {
        $id = (int) $m[1];
        if ($method === 'PATCH') {
            $input = request_json();
            $progress = max(0, min(100, (int) ($input['progress'] ?? 0)));
            $completed = $progress >= 100 || !empty($input['completed']) ? 1 : 0;
            $stmt = $pdo->prepare('UPDATE goals SET progress = :progress, completed = :completed, updated_at = :updated_at WHERE id = :id AND user_id = :user_id');
            $stmt->execute([':progress' => $progress, ':completed' => $completed, ':updated_at' => now_iso(), ':id' => $id, ':user_id' => $userId]);
            send_json(['ok' => true]);
        }
        if ($method === 'DELETE') {
            $stmt = $pdo->prepare('DELETE FROM goals WHERE id = :id AND user_id = :user_id');
            $stmt->execute([':id' => $id, ':user_id' => $userId]);
            send_json(['ok' => true]);
        }
    }

    if ($method === 'GET' && $path === '/dashboard/summary') {
        $today = today_iso();

        $tasksDoneStmt = $pdo->prepare('SELECT COUNT(*) AS count FROM tasks WHERE user_id = :user_id AND done = 1');
        $tasksDoneStmt->execute([':user_id' => $userId]);
        $tasksDone = (int) ($tasksDoneStmt->fetch()['count'] ?? 0);

        $habitsDoneStmt = $pdo->prepare('SELECT COUNT(*) AS count FROM habits WHERE user_id = :user_id AND last_logged_date = :today');
        $habitsDoneStmt->execute([':user_id' => $userId, ':today' => $today]);
        $habitsDoneToday = (int) ($habitsDoneStmt->fetch()['count'] ?? 0);

        $streakStmt = $pdo->prepare('SELECT MAX(streak) AS max_streak FROM habits WHERE user_id = :user_id');
        $streakStmt->execute([':user_id' => $userId]);
        $streakDays = (int) ($streakStmt->fetch()['max_streak'] ?? 0);

        $moodStmt = $pdo->prepare('SELECT mood, created_at FROM moods WHERE user_id = :user_id ORDER BY id DESC');
        $moodStmt->execute([':user_id' => $userId]);
        $latestMoodByDay = [];
        foreach ($moodStmt->fetchAll() as $row) {
            $day = substr((string) $row['created_at'], 0, 10);
            if (!isset($latestMoodByDay[$day])) $latestMoodByDay[$day] = (string) $row['mood'];
        }

        $weekMoods = [];
        foreach (week_dates(7) as $day) $weekMoods[] = ['day' => $day, 'mood' => $latestMoodByDay[$day] ?? ''];

        send_json(['ok' => true, 'summary' => ['streakDays' => $streakDays, 'tasksDone' => $tasksDone, 'habitsDoneToday' => $habitsDoneToday, 'weekMoods' => $weekMoods]]);
    }

    if ($method === 'GET' && $path === '/insights/summary') {
        $week = week_dates(7);

        $moodStmt = $pdo->prepare('SELECT mood, created_at FROM moods WHERE user_id = :user_id ORDER BY id DESC');
        $moodStmt->execute([':user_id' => $userId]);
        $latestMoodByDay = [];
        foreach ($moodStmt->fetchAll() as $row) {
            $day = substr((string) $row['created_at'], 0, 10);
            if (!isset($latestMoodByDay[$day])) $latestMoodByDay[$day] = (string) $row['mood'];
        }

        $moodWeek = [];
        foreach ($week as $day) $moodWeek[] = ['day' => $day, 'mood' => $latestMoodByDay[$day] ?? ''];

        $count = static function ($sql) use ($pdo, $userId): int {
            $stmt = $pdo->prepare($sql);
            $stmt->execute([':user_id' => $userId]);
            return (int) ($stmt->fetch()['count'] ?? 0);
        };

        $tasksDone = $count('SELECT COUNT(*) AS count FROM tasks WHERE user_id = :user_id AND done = 1');
        $goalsTotal = $count('SELECT COUNT(*) AS count FROM goals WHERE user_id = :user_id');
        $journalTotal = $count('SELECT COUNT(*) AS count FROM journal_entries WHERE user_id = :user_id');
        $streakDays = $count('SELECT COALESCE(MAX(streak),0) AS count FROM habits WHERE user_id = :user_id');

        $heatmapDays = week_dates(28);
        $activityCounts = array_fill_keys($heatmapDays, 0);
        $activityQueries = [
            'SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS count FROM moods WHERE user_id = :user_id GROUP BY day',
            'SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS count FROM journal_entries WHERE user_id = :user_id GROUP BY day',
            'SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS count FROM tasks WHERE user_id = :user_id AND done = 1 AND done_at IS NOT NULL GROUP BY day',
            'SELECT last_logged_date AS day, COUNT(*) AS count FROM habits WHERE user_id = :user_id AND last_logged_date IS NOT NULL GROUP BY day',
            'SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS count FROM goals WHERE user_id = :user_id GROUP BY day',
        ];
        foreach ($activityQueries as $sql) {
            $stmt = $pdo->prepare($sql);
            $stmt->execute([':user_id' => $userId]);
            foreach ($stmt->fetchAll() as $row) {
                $day = (string) ($row['day'] ?? '');
                if (isset($activityCounts[$day])) $activityCounts[$day] += (int) ($row['count'] ?? 0);
            }
        }

        $heatmap = [];
        foreach ($heatmapDays as $day) $heatmap[] = ['day' => $day, 'count' => $activityCounts[$day] ?? 0];

        $taskCountByDay = [];
        $taskDayStmt = $pdo->prepare('SELECT substr(done_at, 1, 10) AS day, COUNT(*) AS count FROM tasks WHERE user_id = :user_id AND done = 1 AND done_at IS NOT NULL GROUP BY day');
        $taskDayStmt->execute([':user_id' => $userId]);
        foreach ($taskDayStmt->fetchAll() as $row) $taskCountByDay[(string) $row['day']] = (int) $row['count'];

        $tasksPerDay = [];
        foreach ($week as $day) $tasksPerDay[] = ['day' => $day, 'count' => $taskCountByDay[$day] ?? 0];

        $journalHistoryStmt = $pdo->prepare('SELECT id, content, created_at FROM journal_entries WHERE user_id = :user_id ORDER BY id DESC LIMIT 8');
        $journalHistoryStmt->execute([':user_id' => $userId]);

        send_json([
            'ok' => true,
            'summary' => [
                'moodWeek' => $moodWeek,
                'streakDays' => $streakDays,
                'tasksDone' => $tasksDone,
                'goalsTotal' => $goalsTotal,
                'journalTotal' => $journalTotal,
                'heatmap' => $heatmap,
                'tasksPerDay' => $tasksPerDay,
                'journalHistory' => $journalHistoryStmt->fetchAll(),
            ],
        ]);
    }

    return false;
}
