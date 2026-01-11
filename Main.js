// ==UserScript==
// @name         Bot Post Creator
// @namespace    http://tampermonkey.net/
// @version      1.5
// @description  Adds a floating button to create posts with a bot
// @author       Dmitry ( Дым )
// @match        https://*.xn--d1ah4a.com/*
// @icon         https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTCS05qZj-C_Ay-fCasUoFxPaovcJQzhiwkIw&s
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    let isBotRunning = localStorage.getItem('botRunning') === 'true';
    let botInterval;
    let timerInterval;
    let lastPostTime = localStorage.getItem('botLastPostTime') ? parseInt(localStorage.getItem('botLastPostTime')) : null;
    let botText = localStorage.getItem('botText') || '';
    let addRandomNumbers = localStorage.getItem('addRandomNumbers') === 'true';

    // Function to show notification
    function showNotification(message, type = 'error') {
        const notification = document.createElement('div');
        notification.id = 'bot-notification';
        notification.innerHTML = `
            <span>${message}</span>
            <span id="notification-close">&times;</span>
        `;
        const bgColor = type === 'success' ? '#28a745' : '#dc3545';
        const autoHide = type === 'success' || type === 'info';
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            background-color: ${bgColor};
            color: white;
            padding: 15px 20px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
            z-index: 10001;
            font-size: 16px;
            font-weight: bold;
            text-align: center;
            display: flex;
            align-items: center;
            justify-content: space-between;
            opacity: 0;
            transition: opacity 0.5s;
        `;
        document.body.appendChild(notification);
        // Fade in
        setTimeout(() => notification.style.opacity = '1', 10);

        // Close button
        document.getElementById('notification-close').addEventListener('click', () => {
            notification.style.opacity = '0';
            setTimeout(() => {
                if (document.body.contains(notification)) {
                    document.body.removeChild(notification);
                }
            }, 500);
        });

        // Auto-hide for success and info notifications
        if (autoHide) {
            setTimeout(() => {
                if (document.body.contains(notification)) {
                    notification.style.opacity = '0';
                    setTimeout(() => {
                        if (document.body.contains(notification)) {
                            document.body.removeChild(notification);
                        }
                    }, 500);
                }
            }, 3000);
        }
    }

    // Function to update timer
    function updateTimer() {
        const now = Date.now();
        const nextPostTime = lastPostTime + 21000;
        const timeLeft = Math.max(0, nextPostTime - now);
        const seconds = Math.ceil(timeLeft / 1000);
        document.getElementById('time-left').textContent = seconds + 's';
    }

    // Create the floating button
    const button = document.createElement('div');
    button.id = 'bot-button';
    button.innerHTML = `
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 2C13.1 2 14 2.9 14 4V5H16C17.1 5 18 5.9 18 7V19C18 20.1 17.1 21 16 21H8C6.9 21 6 20.1 6 19V7C6 5.9 6.9 5 8 5H10V4C10 2.9 10.9 2 12 2ZM12 4V5H12V4ZM8 7V19H16V7H8ZM10 9H14V11H10V9ZM10 13H14V15H10V13Z" fill="white"/>
        </svg>
    `;
    button.style.cssText = `
        position: fixed;
        bottom: 20px;
        left: 20px;
        width: 60px;
        height: 60px;
        background: linear-gradient(135deg, #007bff, #0056b3);
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 6px 12px rgba(0, 0, 0, 0.4);
        z-index: 9999;
        transition: all 0.3s ease;
        border: 2px solid rgba(255, 255, 255, 0.2);
    `;
    button.onmouseover = () => {
        button.style.transform = 'scale(1.1)';
        button.style.boxShadow = '0 8px 16px rgba(0, 0, 0, 0.5)';
    };
    button.onmouseout = () => {
        button.style.transform = 'scale(1)';
        button.style.boxShadow = '0 6px 12px rgba(0, 0, 0, 0.4)';
    };
    document.body.appendChild(button);

    // Create the modal window
    const modal = document.createElement('div');
    modal.id = 'bot-modal';
    modal.innerHTML = `
        <div id="modal-overlay"></div>
        <div id="modal-content">
            <span id="modal-close">&times;</span>
            <h2>Universal Bot Poster</h2>
            <p style="font-size: 14px; color: #6c757d; margin: -10px 0 20px 0;">by #КААЛИЦИЯ</p>
            <textarea id="post-text" placeholder="Enter your post text here..."></textarea>
            <label style="display: block; margin: 10px 0; font-size: 14px;">
                <input type="checkbox" id="add-random-numbers"> Add random numbers (1-100000) to each post
            </label>
            <button id="start-bot">Start Bot</button>
            <div id="timer" style="display: none; margin-top: 15px; font-size: 16px; color: #28a745;">Next post in: <span id="time-left"></span></div>
            <div id="message" style="margin-top: 15px;"></div>
        </div>
    `;
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        z-index: 10000;
        display: none;
    `;
    document.body.appendChild(modal);

    // Styles for modal
    const style = document.createElement('style');
    style.textContent = `
        #modal-overlay {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background-color: rgba(0, 0, 0, 0.6);
            backdrop-filter: blur(5px);
        }
        #modal-content {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: linear-gradient(135deg, #ffffff, #f8f9fa);
            padding: 30px;
            border-radius: 12px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
            width: 450px;
            max-width: 90%;
            text-align: center;
            border: 1px solid rgba(0, 0, 0, 0.1);
        }
        #modal-close {
            position: absolute;
            top: 15px;
            right: 20px;
            font-size: 28px;
            cursor: pointer;
            color: #6c757d;
            transition: color 0.3s;
        }
        #modal-close:hover {
            color: #495057;
        }
        #modal-content h2 {
            margin-bottom: 20px;
            color: #343a40;
            font-family: 'Arial', sans-serif;
            font-size: 24px;
        }
        #post-text {
            width: 100%;
            margin: 15px 0;
            padding: 15px;
            border: 2px solid #ced4da;
            border-radius: 8px;
            resize: vertical;
            font-family: 'Arial', sans-serif;
            font-size: 16px;
            transition: border-color 0.3s;
            box-sizing: border-box;
        }
        #post-text:focus {
            outline: none;
            border-color: #007bff;
            box-shadow: 0 0 5px rgba(0, 123, 255, 0.5);
        }
        #start-bot {
            background: linear-gradient(135deg, #28a745, #20c997);
            color: white;
            border: none;
            padding: 12px 25px;
            border-radius: 8px;
            cursor: pointer;
            font-size: 18px;
            font-weight: bold;
            transition: all 0.3s ease;
            margin-top: 10px;
        }
        #start-bot:hover {
            background: linear-gradient(135deg, #218838, #17a2b8);
            transform: translateY(-2px);
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
        }
        #start-bot.running {
            background: linear-gradient(135deg, #dc3545, #c82333);
        }
        #start-bot.running:hover {
            background: linear-gradient(135deg, #bd2130, #a02622);
        }
        #message {
            font-size: 14px;
            font-weight: bold;
            color: #dc3545;
        }
        #notification-close {
            font-size: 24px;
            cursor: pointer;
            margin-left: 10px;
        }
        #notification-close:hover {
            color: #ccc;
        }
    `;
    document.head.appendChild(style);

    // Restore state on page load
    if (isBotRunning) {
        document.getElementById('post-text').value = botText;
        document.getElementById('add-random-numbers').checked = addRandomNumbers;
        document.getElementById('start-bot').textContent = 'Stop Bot';
        document.getElementById('start-bot').classList.add('running');
        document.getElementById('timer').style.display = 'block';
        updateTimer();
        timerInterval = setInterval(updateTimer, 1000);

        // Restart the bot
        botInterval = setInterval(async () => {
            try {
                await create_post(botText, addRandomNumbers);
                lastPostTime = Date.now();
                localStorage.setItem('botLastPostTime', lastPostTime.toString());
                showNotification('Post sent successfully!', 'success');
                updateTimer();
            } catch (error) {
                console.error('Error in create_post:', error);
                clearInterval(botInterval);
                isBotRunning = false;
                localStorage.setItem('botRunning', 'false');
                document.getElementById('start-bot').textContent = 'Start Bot';
                document.getElementById('start-bot').classList.remove('running');
                document.getElementById('timer').style.display = 'none';
                if (timerInterval) {
                    clearInterval(timerInterval);
                    timerInterval = null;
                }
                showNotification(error.message, 'error');
            }
        }, 21000);
    }

    // Event listeners
    button.addEventListener('click', () => {
        modal.style.display = 'block';
        document.getElementById('post-text').value = botText;
        document.getElementById('add-random-numbers').checked = addRandomNumbers;
        if (isBotRunning) {
            document.getElementById('timer').style.display = 'block';
            updateTimer();
            timerInterval = setInterval(updateTimer, 1000);
        }
    });

    document.getElementById('modal-close').addEventListener('click', () => {
        modal.style.display = 'none';
        document.getElementById('message').textContent = '';
        document.getElementById('timer').style.display = 'none';
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
    });

    document.getElementById('modal-overlay').addEventListener('click', () => {
        modal.style.display = 'none';
        document.getElementById('message').textContent = '';
        document.getElementById('timer').style.display = 'none';
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
    });

    const startBotButton = document.getElementById('start-bot');
    startBotButton.addEventListener('click', () => {
        const text = document.getElementById('post-text').value.trim();
        const messageDiv = document.getElementById('message');
        const checkbox = document.getElementById('add-random-numbers');
        if (!isBotRunning) {
            if (text === '') {
                messageDiv.textContent = 'Please enter some text for the post.';
                return;
            }
            messageDiv.textContent = '';
            isBotRunning = true;
            botText = text;
            addRandomNumbers = checkbox.checked;
            localStorage.setItem('botRunning', 'true');
            localStorage.setItem('botText', botText);
            localStorage.setItem('addRandomNumbers', addRandomNumbers.toString());
            startBotButton.textContent = 'Stop Bot';
            startBotButton.classList.add('running');
            document.getElementById('timer').style.display = 'block';
            showNotification('Bot started!', 'info');

            const now = Date.now();
            const timeSinceLast = lastPostTime ? now - lastPostTime : 21001; // If no last post, treat as if 21+ seconds passed

            if (timeSinceLast >= 21000) {
                // Post immediately
                (async () => {
                    try {
                        await create_post(botText, addRandomNumbers);
                        lastPostTime = now;
                        localStorage.setItem('botLastPostTime', lastPostTime.toString());
                        showNotification('Post sent successfully!', 'success');
                        updateTimer();
                    } catch (error) {
                        console.error('Error in create_post:', error);
                        clearInterval(botInterval);
                        isBotRunning = false;
                        localStorage.setItem('botRunning', 'false');
                        startBotButton.textContent = 'Start Bot';
                        startBotButton.classList.remove('running');
                        document.getElementById('timer').style.display = 'none';
                        if (timerInterval) {
                            clearInterval(timerInterval);
                            timerInterval = null;
                        }
                        showNotification(error.message, 'error');
                        return;
                    }
                })();
            } else {
                // Wait for the remaining time
                const waitTime = 21000 - timeSinceLast;
                setTimeout(async () => {
                    if (!isBotRunning) return; // In case stopped while waiting
                    try {
                        await create_post(botText, addRandomNumbers);
                        lastPostTime = Date.now();
                        localStorage.setItem('botLastPostTime', lastPostTime.toString());
                        showNotification('Post sent successfully!', 'success');
                        updateTimer();
                    } catch (error) {
                        console.error('Error in create_post:', error);
                        clearInterval(botInterval);
                        isBotRunning = false;
                        localStorage.setItem('botRunning', 'false');
                        startBotButton.textContent = 'Start Bot';
                        startBotButton.classList.remove('running');
                        document.getElementById('timer').style.display = 'none';
                        if (timerInterval) {
                            clearInterval(timerInterval);
                            timerInterval = null;
                        }
                        showNotification(error.message, 'error');
                        return;
                    }
                }, waitTime);
            }

            // Start the interval (21 seconds)
            botInterval = setInterval(async () => {
                try {
                    await create_post(botText, addRandomNumbers);
                    lastPostTime = Date.now();
                    localStorage.setItem('botLastPostTime', lastPostTime.toString());
                    showNotification('Post sent successfully!', 'success');
                    updateTimer();
                } catch (error) {
                    console.error('Error in create_post:', error);
                    clearInterval(botInterval);
                    isBotRunning = false;
                    localStorage.setItem('botRunning', 'false');
                    startBotButton.textContent = 'Start Bot';
                    startBotButton.classList.remove('running');
                    document.getElementById('timer').style.display = 'none';
                    if (timerInterval) {
                        clearInterval(timerInterval);
                        timerInterval = null;
                    }
                    showNotification(error.message, 'error');
                }
            }, 21000);

            // Start timer update
            timerInterval = setInterval(updateTimer, 1000);
        } else {
            // Stop the bot
            clearInterval(botInterval);
            clearInterval(timerInterval);
            timerInterval = null;
            isBotRunning = false;
            localStorage.setItem('botRunning', 'false');
            startBotButton.textContent = 'Start Bot';
            startBotButton.classList.remove('running');
            document.getElementById('timer').style.display = 'none';
            messageDiv.textContent = 'Bot stopped.';
            showNotification('Bot stopped!', 'info');
        }
    });

    // Function to create post
    async function create_post(text, addRandom) {
        let finalText = text;
        if (addRandom) {
            const randomNum = Math.floor(Math.random() * 100000) + 1;
            finalText = text + '\n\n[' + randomNum + ']';
        }
        try {
            // Refresh token
            const resRefresh = await fetch('/api/v1/auth/refresh', { method: 'POST' });
            if (!resRefresh.ok) {
                throw new Error(`Refresh failed with status ${resRefresh.status}`);
            }
            const { accessToken } = await resRefresh.json();

            // Send post
            const resPost = await fetch('/api/posts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${accessToken}` },
                body: JSON.stringify({ content: finalText })
            });

            if (resPost.status === 429) {
                throw new Error('Too many posts. Bot stopped.');
            } else if (resPost.status !== 200 && resPost.status !== 201) {
                throw new Error(`Post failed with status ${resPost.status}`);
            }

            console.log('Post created successfully');
        } catch (error) {
            throw error; // Re-throw to be caught by the caller
        }
    }
})();
