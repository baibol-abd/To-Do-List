// === КОНФИГУРАЦИЯ API ===
// В реальном проекте здесь был бы твой URL. 
// Мы используем бесплатный mock-API для демонстрации.
const API_URL = 'https://jsonplaceholder.typicode.com/todos';

// === СОСТОЯНИЕ ===
let tasks = []; // Данные теперь загружаются асинхронно
let currentFilter = 'all';
let searchQuery = '';
let currentSort = 'date';
let isApiMode = false; // Флаг: работаем с API или с LocalStorage

// === DOM ЭЛЕМЕНТЫ ===
const taskList = document.getElementById('task-list');
const emptyState = document.getElementById('empty-state');
const addInput = document.getElementById('new-task-input');
const searchInput = document.getElementById('search-input');
const sortSelect = document.getElementById('sort-select');
const themeToggle = document.getElementById('theme-toggle');
const toast = document.getElementById('toast');

// === УТИЛИТЫ (УВЕДОМЛЕНИЯ) ===
function showToast(message, isError = false) {
    toast.textContent = message;
    toast.style.background = isError ? '#EF4444' : '#333';
    toast.style.opacity = '1';
    setTimeout(() => { toast.style.opacity = '0'; }, 3000);
}

// === API СЕРВИС (Реальные запросы) ===
const ApiService = {
    getHeaders() {
        const key = localStorage.getItem('taskly_api_key') || '';
        return {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${key}` // Добавляем ключ в заголовок
        };
    },

    async getTasks() {
        const response = await fetch(`${API_URL}?_limit=6`, { headers: this.getHeaders() });
        if (!response.ok) throw new Error('Ошибка загрузки');
        const data = await response.json();
        // Адаптируем ответ API под нашу структуру
        return data.map(item => ({
            id: item.id,
            title: item.title,
            desc: '',
            cat: 'Работа', // В mock API нет категорий, ставим по умолчанию
            date: new Date().toISOString(),
            priority: 'medium',
            completed: item.completed
        }));
    },

    async createTask(task) {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: this.getHeaders(),
            body: JSON.stringify(task)
        });
        if (!response.ok) throw new Error('Ошибка создания');
        return await response.json();
    },

    async updateTask(id, updates) {
        const response = await fetch(`${API_URL}/${id}`, {
            method: 'PATCH',
            headers: this.getHeaders(),
            body: JSON.stringify(updates)
        });
        if (!response.ok) throw new Error('Ошибка обновления');
        return await response.json();
    },

    async deleteTask(id) {
        const response = await fetch(`${API_URL}/${id}`, {
            method: 'DELETE',
            headers: this.getHeaders()
        });
        if (!response.ok) throw new Error('Ошибка удаления');
        return true;
    }
};

// === ЛОКАЛЬНОЕ ХРАНИЛИЩЕ (Fallback) ===
function getLocalTasks() {
    return JSON.parse(localStorage.getItem('taskly_tasks')) || [
        { id: 1, title: 'Подготовить презентацию для команды', desc: 'Собрать итоги недели', cat: 'Работа', date: '2026-12-07T10:00', priority: 'high', completed: false },
        { id: 2, title: 'Записаться на тренировку', desc: '', cat: 'Личное', date: '2026-12-07T12:30', priority: 'medium', completed: false },
        { id: 3, title: 'Пройти урок по JavaScript', desc: '', cat: 'Учёба', date: '2026-12-07T16:00', priority: 'medium', completed: false }
    ];
}

function saveLocalTasks() {
    if (!isApiMode) {
        localStorage.setItem('taskly_tasks', JSON.stringify(tasks));
    }
}

// === ИНИЦИАЛИЗАЦИЯ ===
async function init() {
    // 1. Тема
    const savedTheme = localStorage.getItem('taskly_theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);

    // 2. Проверка API ключа
    const key = localStorage.getItem('taskly_api_key');
    isApiMode = !!key; // Если ключ есть, включаем API режим
    updateApiStatus();

    // 3. Загрузка данных
    await loadTasks();
}

async function loadTasks() {
    if (isApiMode) {
        try {
            taskList.innerHTML = '<p style="text-align:center; color:var(--text-muted);">Загрузка с сервера...</p>';
            tasks = await ApiService.getTasks();
            showToast('Данные успешно загружены с API');
        } catch (error) {
            console.error(error);
            showToast('Ошибка сети. Переключено на локальный режим.', true);
            isApiMode = false;
            tasks = getLocalTasks();
        }
    } else {
        tasks = getLocalTasks();
    }
    render();
}

// === РЕНДЕР ===
function render() {
    // Фильтрация
    let filtered = tasks.filter(task => {
        const matchesFilter = 
            currentFilter === 'all' ? true :
            currentFilter === 'active' ? !task.completed :
            task.completed;
        
        const matchesSearch = task.title.toLowerCase().includes(searchQuery.toLowerCase());
        
        return matchesFilter && matchesSearch;
    });

    // Сортировка
    filtered.sort((a, b) => {
        if (currentSort === 'date') {
            return new Date(a.date) - new Date(b.date);
        } else if (currentSort === 'priority') {
            const p = { high: 1, medium: 2, low: 3 };
            return p[a.priority] - p[b.priority];
        }
        return 0;
    });

    // Отрисовка
    taskList.innerHTML = '';
    if (filtered.length === 0) {
        emptyState.style.display = 'block';
    } else {
        emptyState.style.display = 'none';
        filtered.forEach(task => {
            const card = document.createElement('div');
            card.className = `task-card ${task.completed ? 'completed' : ''}`;
            card.setAttribute('data-cat', task.cat || 'Работа');
            
            const timeStr = new Date(task.date).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
            
            card.innerHTML = `
                <div class="task-checkbox" onclick="toggleTask(${task.id})">
                    ${task.completed ? '✓' : ''}
                </div>
                <div class="task-content">
                    <div class="task-title">${task.title}</div>
                    <div class="task-meta">
                        <span class="task-cat-badge">${task.cat || 'Работа'}</span>
                        <span>📅 Сегодня, ${timeStr}</span>
                    </div>
                </div>
                <div class="task-actions">
                    <button class="action-btn" onclick="openEditModal(${task.id})" title="Редактировать">✏️</button>
                    <button class="action-btn" onclick="deleteTask(${task.id})" title="Удалить">🗑️</button>
                </div>
            `;
            taskList.appendChild(card);
        });
    }

    updateStats();
    updateCounts();
    saveLocalTasks(); // Сохраняем локально только если не в API-режиме
}

// === СТАТИСТИКА ===
function updateStats() {
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    const remaining = total - completed;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-completed').textContent = completed;
    document.getElementById('stat-remaining').textContent = remaining;
    document.getElementById('progress-text').textContent = `${percent}%`;
    document.getElementById('progress-fraction').textContent = `${completed} из ${total} задач`;

    const circle = document.getElementById('progress-circle');
    const circumference = 2 * Math.PI * 34;
    const offset = circumference - (percent / 100) * circumference;
    circle.style.strokeDasharray = circumference;
    circle.style.strokeDashoffset = offset;
}

function updateCounts() {
    document.getElementById('count-all').textContent = tasks.length;
    document.getElementById('count-active').textContent = tasks.filter(t => !t.completed).length;
    document.getElementById('count-completed').textContent = tasks.filter(t => t.completed).length;
}

// === CRUD ОПЕРАЦИИ ===
async function addTask() {
    const text = addInput.value.trim();
    if (!text) return;

    let cat = 'Работа';
    if (text.includes('#Личное')) cat = 'Личное';
    if (text.includes('#Учёба')) cat = 'Учёба';

    const newTask = {
        id: Date.now(), // Временно
        title: text.replace(/#\w+/g, '').trim(),
        desc: '',
        cat: cat,
        date: new Date().toISOString(),
        priority: 'medium',
        completed: false
    };

    if (isApiMode) {
        try {
            const savedTask = await ApiService.createTask(newTask);
            // MockAPI возвращает объект с новым ID, но для простоты берем то, что вернул сервер
            // Если jsonplaceholder, он вернет { id: 201, ... }
            newTask.id = savedTask.id; 
            showToast('Задача сохранена на сервере');
        } catch (error) {
            showToast('Не удалось сохранить на сервере', true);
            return;
        }
    }

    tasks.push(newTask);
    addInput.value = '';
    render();
}

async function toggleTask(id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    
    const newCompleted = !task.completed;

    if (isApiMode) {
        try {
            await ApiService.updateTask(id, { completed: newCompleted });
            showToast('Статус обновлен на сервере');
        } catch (error) {
            showToast('Ошибка при обновлении статуса', true);
            return;
        }
    }

    task.completed = newCompleted;
    render();
}

async function deleteTask(id) {
    if (!confirm('Удалить задачу?')) return;

    if (isApiMode) {
        try {
            await ApiService.deleteTask(id);
            showToast('Задача удалена с сервера');
        } catch (error) {
            showToast('Ошибка удаления на сервере', true);
            return;
        }
    }

    tasks = tasks.filter(t => t.id !== id);
    render();
}

// === МОДАЛКА РЕДАКТИРОВАНИЯ ===
function openEditModal(id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    document.getElementById('edit-id').value = task.id;
    document.getElementById('edit-title').value = task.title;
    document.getElementById('edit-desc').value = task.desc || '';
    
    const dateObj = new Date(task.date);
    const dateStr = dateObj.toISOString().split('T')[0];
    document.getElementById('edit-date').value = dateStr;

    document.querySelector(`input[name="edit-cat"][value="${task.cat || 'Работа'}"]`).checked = true;
    document.querySelector(`input[name="edit-priority"][value="${task.priority || 'medium'}"]`).checked = true;

    document.getElementById('edit-modal').classList.add('active');
}

document.getElementById('save-edit-btn').addEventListener('click', async () => {
    const id = parseInt(document.getElementById('edit-id').value);
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    const updates = {
        title: document.getElementById('edit-title').value,
        desc: document.getElementById('edit-desc').value,
        cat: document.querySelector('input[name="edit-cat"]:checked').value,
        date: document.getElementById('edit-date').value + 'T12:00',
        priority: document.querySelector('input[name="edit-priority"]:checked').value
    };

    if (isApiMode) {
        try {
            await ApiService.updateTask(id, updates);
            showToast('Изменения сохранены на сервере');
        } catch (error) {
            showToast('Ошибка при сохранении изменений', true);
            return;
        }
    }

    Object.assign(task, updates);
    render();
    closeModal('edit-modal');
});

// === НАСТРОЙКИ (API KEY) ===
document.getElementById('toggle-api-visibility').addEventListener('click', (e) => {
    const input = document.getElementById('api-key-input');
    if (input.type === 'password') {
        input.type = 'text';
        e.target.textContent = 'Скрыть';
    } else {
        input.type = 'password';
        e.target.textContent = 'Показать';
    }
});

document.getElementById('save-api-btn').addEventListener('click', async () => {
    const key = document.getElementById('api-key-input').value.trim();
    
    if (key) {
        localStorage.setItem('taskly_api_key', key);
        isApiMode = true;
        updateApiStatus();
        closeModal('settings-modal');
        showToast('API-ключ сохранен. Переключение в режим API...');
        await loadTasks(); // Перезагружаем данные с сервера
    } else {
        // Удаляем ключ
        localStorage.removeItem('taskly_api_key');
        isApiMode = false;
        updateApiStatus();
        closeModal('settings-modal');
        showToast('Ключ удален. Переключение в локальный режим.');
        await loadTasks(); // Загружаем локальные данные
    }
});

function updateApiStatus() {
    const key = localStorage.getItem('taskly_api_key');
    const statusEl = document.getElementById('api-status');
    if (key) {
        statusEl.className = 'api-status connected';
        statusEl.innerHTML = '✓ Подключено (API-режим)';
        document.getElementById('api-key-input').value = key;
    } else {
        statusEl.className = 'api-status';
        statusEl.innerHTML = '🔑 Ключ не задан (Локальный режим)';
        document.getElementById('api-key-input').value = '';
    }
}

// === ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ===
function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

function updateThemeIcon(theme) {
    themeToggle.textContent = theme === 'light' ? '🌙' : '☀️';
}

// === ОБРАБОТЧИКИ СОБЫТИЙ ===
themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('taskly_theme', next);
    updateThemeIcon(next);
});

document.getElementById('settings-btn').addEventListener('click', () => {
    updateApiStatus();
    document.getElementById('settings-modal').classList.add('active');
});

document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
            overlay.classList.remove('active');
        }
    });
});

document.getElementById('add-task-btn').addEventListener('click', addTask);
addInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addTask();
});

searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    render();
});

sortSelect.addEventListener('change', (e) => {
    currentSort = e.target.value;
    render();
});

document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', (e) => {
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        e.target.closest('.tab').classList.add('active');
        currentFilter = e.target.closest('.tab').dataset.filter;
        render();
    });
});

// Запуск
init();