// GLOBAL APPLICATION STATE
const state = {
    customer: {
        nickname: '',
        mbti: '',
        additionalPref: '',
        forbidMarriage: true,
        forbidJob: true,
        allowAppearancePraise: false,
        activeService: 'salon', // 'salon', 'taxi', 'massage'
        talkMode: 'silent', // 'silent', 'talk'
        isMatched: false,
        serviceStatus: 'idle', // 'idle', 'pending', 'in_progress'
        selectedTime: '', // selected reservation time
        activeRequests: [], // list of active bell/custom requests waiting for resolve
        taxiPickup: '서울역',
        taxiDropoff: '홍대입구역'
    },
    provider: {
        activeClientId: null,
        resolvedRequests: [],
    },
    system: {
        audioCtx: null
    }
};

// Web Audio API Sound Synthesizer
function playSound(type) {
    try {
        if (!state.system.audioCtx) {
            state.system.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        
        const ctx = state.system.audioCtx;
        
        // If suspended by browser policy, resume it
        if (ctx.state === 'suspended') {
            ctx.resume();
        }

        if (type === 'bell') {
            // Ding-Dong sound (high then medium pitch)
            const osc1 = ctx.createOscillator();
            const gain = ctx.createGain();
            
            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
            osc1.frequency.setValueAtTime(440.00, ctx.currentTime + 0.3); // A4
            
            gain.gain.setValueAtTime(0.3, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
            
            osc1.connect(gain);
            gain.connect(ctx.destination);
            
            osc1.start();
            osc1.stop(ctx.currentTime + 0.8);
        } else if (type === 'success') {
            // Soft confirmation chime
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
            osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1); // E5
            osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.2); // G5
            
            gain.gain.setValueAtTime(0.2, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
            
            osc.connect(gain);
            gain.connect(ctx.destination);
            
            osc.start();
            osc.stop(ctx.currentTime + 0.5);
        }
    } catch (e) {
        console.warn("Audio Context failed to play sound: ", e);
    }
}

// SCREEN TRANSITIONS
function transitionCustomerScreen(screenId) {
    const screens = document.querySelectorAll('#customer-screen-container .screen');
    screens.forEach(s => {
        s.classList.remove('active');
    });
    
    const targetScreen = document.getElementById(screenId);
    if (targetScreen) {
        targetScreen.classList.add('active');
    }
}

// SIMULATION MODE SWITCHER (SWAP DOM CONTAINERS)
function setSimulationMode(mode) {
    const phoneContent = document.getElementById('customer-screen-container');
    const tabletContent = document.getElementById('provider-screen-container');
    const smartphoneFrame = document.querySelector('.smartphone-frame');
    const tabletFrame = document.querySelector('.tablet-frame');
    const labels = document.querySelectorAll('.device-label');
    
    if (mode === 'swapped') {
        smartphoneFrame.appendChild(tabletContent);
        tabletFrame.appendChild(phoneContent);
        document.body.classList.add('layout-swapped');
        
        if (labels.length >= 2) {
            labels[0].innerHTML = `<span class="icon">📟</span> 제공자용 단말기 (Provider Mobile) <div class="provider-type-indicator"><span id="provider-role-badge">${document.getElementById('provider-role-badge')?.textContent || '💇 미용사 모드'}</span></div>`;
            labels[1].innerHTML = `<span class="icon">📱</span> 고객용 단말기 (Customer Tablet)`;
        }
    } else {
        smartphoneFrame.appendChild(phoneContent);
        tabletFrame.appendChild(tabletContent);
        document.body.classList.remove('layout-swapped');
        
        if (labels.length >= 2) {
            labels[0].innerHTML = `<span class="icon">📱</span> 고객용 단말기 (Customer Mobile)`;
            labels[1].innerHTML = `<span class="icon">📟</span> 제공자용 단말기 (Provider Tablet) <div class="provider-type-indicator"><span id="provider-role-badge">${document.getElementById('provider-role-badge')?.textContent || '💇 미용사 모드'}</span></div>`;
        }
    }
}

// DYNAMIC TTS BUTTONS RENDERER
function renderTTSButtons() {
    const container = document.getElementById('tts-quick-phrases-container');
    if (!container) return;

    // Clear current content
    container.innerHTML = '';

    const service = state.customer.activeService; // 'salon', 'taxi', 'massage'

    // 1. Basic Conversation TTS Phrases
    const basicPhrases = [
        { name: '👋 안녕하세요', tts: '안녕하세요' },
        { name: '🙏 감사합니다', tts: '감사합니다' },
        { name: '👍 네', tts: '네, 괜찮습니다' },
        { name: '👎 아니요', tts: '아니요, 괜찮습니다' },
        { name: '⏱️ 잠시만요', tts: '잠시만요' }
    ];

    // 2. Common Service Bells (now converted to TTS)
    const commonPhrases = [
        { name: '❄️ 추워요', tts: '추워요' },
        { name: '🔥 더워요', tts: '더워요' },
        { name: '🤫 조용히 해주세요', tts: '조용히 해주세요' }
    ];

    // 3. Service-Specific Bells (now converted to TTS)
    const serviceSpecificPhrases = {
        salon: [
            { name: '🌡️ 물 온도 조절', tts: '물 온도 맞춰주세요' },
            { name: '🔥 뜨거워요', tts: '뜨거워요' },
            { name: '🩹 아파요', tts: '아파요' },
            { name: '🧴 물이 튀어요', tts: '물이 튀어요' },
            { name: '💺 의자 조절', tts: '의자 조절해주세요' }
        ],
        taxi: [
            { name: '🚕 천천히', tts: '천천히 가주세요' },
            { name: '⚡ 빨리', tts: '빨리 가주세요' },
            { name: '🧭 경로 변경', tts: '경로 변경 원해요' },
            { name: '🔇 음악 끄기', tts: '음악 꺼주세요' }
        ],
        massage: [
            { name: '⚡ 세게', tts: '강하게 해주세요' },
            { name: '🍃 살살', tts: '약하게 해주세요' },
            { name: '🩹 아파요', tts: '아파요' },
            { name: '💺 자세 불편', tts: '자세가 불편해요' }
        ]
    };

    const activePhrases = [
        ...basicPhrases,
        ...commonPhrases,
        ...(serviceSpecificPhrases[service] || [])
    ];

    const inProgress = (state.customer.serviceStatus === 'in_progress');

    activePhrases.forEach(phrase => {
        const btn = document.createElement('button');
        btn.className = 'btn btn-tts-quick';
        btn.dataset.tts = phrase.tts;
        btn.disabled = !inProgress;
        btn.textContent = phrase.name;
        
        btn.addEventListener('click', () => {
            sendTTSMessage(phrase.tts);
        });
        
        container.appendChild(btn);
    });
}

// INITIALIZE APP LOGIC
document.addEventListener('DOMContentLoaded', () => {
    // ----------------------------------------
    // SCREEN 2: NICKNAME INPUT LOGIC
    // ----------------------------------------
    const nicknameInput = document.getElementById('input-nickname');
    const checkNicknameBtn = document.getElementById('btn-check-nickname');
    const nicknameNextBtn = document.getElementById('btn-nickname-next');
    const validationMsg = document.getElementById('nickname-validation-msg');
    
    let isNicknameChecked = false;

    nicknameInput.addEventListener('input', () => {
        isNicknameChecked = false;
        nicknameNextBtn.disabled = true;
        validationMsg.textContent = '';
        validationMsg.className = 'validation-msg';
    });

    checkNicknameBtn.addEventListener('click', () => {
        const val = nicknameInput.value.trim();
        if (val.length < 2 || val.length > 8) {
            validationMsg.textContent = '닉네임은 2~8자 사이여야 합니다.';
            validationMsg.className = 'validation-msg error';
            isNicknameChecked = false;
            nicknameNextBtn.disabled = true;
            return;
        }

        // Mock database check
        setTimeout(() => {
            isNicknameChecked = true;
            validationMsg.textContent = '사용 가능한 닉네임입니다.';
            validationMsg.className = 'validation-msg success';
            nicknameNextBtn.disabled = false;
            state.customer.nickname = val;
        }, 300);
    });

    nicknameNextBtn.addEventListener('click', () => {
        if (isNicknameChecked && state.customer.nickname) {
            // Setup next screen values
            document.getElementById('display-nickname').textContent = state.customer.nickname;
            document.getElementById('console-username').textContent = state.customer.nickname;
            
            // Choose dynamic avatar based on nickname length
            const avatars = ['🦊', '🐱', '🐼', '🐰', '🦁', '🦉', '🎨', '🚀'];
            const avatarIdx = state.customer.nickname.length % avatars.length;
            document.querySelectorAll('.avatar-circle span, .avatar-mini').forEach(el => {
                el.textContent = avatars[avatarIdx];
            });

            transitionCustomerScreen('c-screen-role-select');
        }
    });

    // ----------------------------------------
    // SCREEN 2.5: ROLE SELECTION LOGIC
    // ----------------------------------------
    const btnRoleCustomer = document.getElementById('btn-role-customer');
    const btnRoleProvider = document.getElementById('btn-role-provider');

    btnRoleCustomer.addEventListener('click', () => {
        setSimulationMode('normal');
        transitionCustomerScreen('c-screen-profile');
    });

    btnRoleProvider.addEventListener('click', () => {
        setSimulationMode('swapped');
        
        // Seed default matched customer state so provider screen is ready to play
        state.customer.isMatched = true;
        state.customer.serviceStatus = 'pending';
        state.customer.selectedTime = '14:00';
        state.customer.nickname = state.customer.nickname || '테스트고객';
        state.customer.mbti = 'INFP';
        state.customer.talkMode = 'silent';
        state.customer.additionalPref = '조용히 목적지까지 가고 싶습니다.';
        state.customer.forbidMarriage = true;
        state.customer.forbidJob = true;
        state.customer.allowAppearancePraise = false;
        state.customer.taxiPickup = '서울역';
        state.customer.taxiDropoff = '홍대입구역';

        // Sync inputs in case they are viewed on tablet
        document.getElementById('display-nickname').textContent = state.customer.nickname;
        document.getElementById('console-username').textContent = state.customer.nickname;
        document.getElementById('select-mbti').value = 'INFP';
        document.getElementById('input-preference').value = '조용히 목적지까지 가고 싶습니다.';
        document.getElementById('chk-marriage').checked = true;
        document.getElementById('chk-job').checked = true;
        document.getElementById('toggle-appearance').checked = false;
        document.getElementById('input-taxi-pickup').value = '서울역';
        document.getElementById('input-taxi-dropoff').value = '홍대입구역';
        document.getElementById('select-reservation-time').value = '14:00';

        // Enable Bell buttons on customer console (now on tablet)
        renderTTSButtons();

        // Show matched banner on customer console (now on tablet)
        document.getElementById('booking-trigger-section').classList.add('hidden');
        document.getElementById('active-service-section').classList.remove('hidden');
        updateCustomerConsoleLabels();

        // Update provider view
        updateProviderView();

        // Transition customer screen (on tablet) to main console
        transitionCustomerScreen('c-screen-console');

        // Play sound
        playSound('success');
    });

    // ----------------------------------------
    // SCREEN 3: PROFILE SETTING LOGIC
    // ----------------------------------------
    const selectMbti = document.getElementById('select-mbti');
    const inputPreference = document.getElementById('input-preference');
    const chkMarriage = document.getElementById('chk-marriage');
    const chkJob = document.getElementById('chk-job');
    const toggleAppearance = document.getElementById('toggle-appearance');
    const profileCompleteBtn = document.getElementById('btn-profile-complete');

    profileCompleteBtn.addEventListener('click', () => {
        if (!selectMbti.value) {
            alert('MBTI를 선택해주세요!');
            return;
        }

        state.customer.mbti = selectMbti.value;
        state.customer.additionalPref = inputPreference.value.trim();
        state.customer.forbidMarriage = chkMarriage.checked;
        state.customer.forbidJob = chkJob.checked;
        state.customer.allowAppearancePraise = toggleAppearance.checked;

        // Sync with dashboard
        updateProviderView();
        
        transitionCustomerScreen('c-screen-console');
    });

    // ----------------------------------------
    // SCREEN 4: CONSOLE LOGIC
    // ----------------------------------------
    const serviceTabs = document.querySelectorAll('.service-tab');
    const modeBtnSilent = document.getElementById('mode-btn-silent');
    const modeBtnTalk = document.getElementById('mode-btn-talk');
    const requestServiceBtn = document.getElementById('btn-request-service');
    const cancelServiceBtn = document.getElementById('btn-cancel-service');
    const bookingTriggerSec = document.getElementById('booking-trigger-section');
    const activeServiceSec = document.getElementById('active-service-section');
    const activeServiceDesc = document.getElementById('active-service-desc');
    const providerRoleBadge = document.getElementById('provider-role-badge');
    
    // Render initial push bells
    renderTTSButtons();

    // Render initial customer console labels
    updateCustomerConsoleLabels();

    serviceTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            if (state.customer.isMatched) {
                const isReservation = state.customer.activeService === 'salon' || state.customer.activeService === 'massage';
                if (isReservation) {
                    alert('이미 예약을 이용 중입니다. 예약 종료 후 다른 서비스를 이용해 주세요.');
                } else {
                    alert('이미 서비스를 이용 중입니다. 서비스 종료 후 다른 매칭을 신청해 주세요.');
                }
                return;
            }
            
            serviceTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            state.customer.activeService = tab.dataset.service;
            
            // Sync provider role preview title
            let roleText = '💇 미용사 모드';
            if (state.customer.activeService === 'taxi') roleText = '🚕 택시기사 모드';
            if (state.customer.activeService === 'massage') roleText = '💆 마사지사 모드';
            providerRoleBadge.textContent = roleText;

            // Toggle taxi location fields
            const taxiFields = document.getElementById('taxi-location-fields');
            const reservationTimeFields = document.getElementById('reservation-time-fields');
            if (state.customer.activeService === 'taxi') {
                taxiFields.classList.remove('hidden');
                reservationTimeFields.classList.add('hidden');
            } else {
                taxiFields.classList.add('hidden');
                reservationTimeFields.classList.remove('hidden');
            }

            // Re-render push bells for selected service
            renderTTSButtons();

            // Update labels
            updateCustomerConsoleLabels();
        });
    });

    // Talk Mode Buttons
    modeBtnSilent.addEventListener('click', () => {
        modeBtnSilent.classList.add('active');
        modeBtnTalk.classList.remove('active');
        state.customer.talkMode = 'silent';
        updateProviderView();
    });

    modeBtnTalk.addEventListener('click', () => {
        modeBtnTalk.classList.add('active');
        modeBtnSilent.classList.remove('active');
        state.customer.talkMode = 'talk';
        updateProviderView();
    });

    // Match Request Trigger
    requestServiceBtn.addEventListener('click', () => {
        const service = state.customer.activeService;
        const isReservation = service === 'salon' || service === 'massage';
        
        if (isReservation) {
            const selectedTimeVal = document.getElementById('select-reservation-time').value;
            if (!selectedTimeVal) {
                alert('예약 시간을 선택해 주세요.');
                return;
            }
            state.customer.selectedTime = selectedTimeVal;
        } else {
            state.customer.selectedTime = '';
        }

        state.customer.isMatched = true;
        state.customer.serviceStatus = 'pending';
        
        // Capture taxi locations if active service is taxi
        if (state.customer.activeService === 'taxi') {
            state.customer.taxiPickup = document.getElementById('input-taxi-pickup').value.trim() || '서울역';
            state.customer.taxiDropoff = document.getElementById('input-taxi-dropoff').value.trim() || '홍대입구역';
        }
        
        // UI toggle
        bookingTriggerSec.classList.add('hidden');
        activeServiceSec.classList.remove('hidden');
        
        // Update labels
        updateCustomerConsoleLabels();

        // Enable Bell buttons
        renderTTSButtons();

        // Sound effect
        playSound('success');

        // Update provider view
        updateProviderView();
    });

    // Cancel Service
    cancelServiceBtn.addEventListener('click', () => {
        state.customer.isMatched = false;
        state.customer.serviceStatus = 'idle';
        state.customer.selectedTime = '';
        
        bookingTriggerSec.classList.remove('hidden');
        activeServiceSec.classList.add('hidden');

        // Update labels
        updateCustomerConsoleLabels();

        // Disable Bell buttons
        renderTTSButtons();

        // Reset details
        updateProviderView();
    });

    // ----------------------------------------
    // PROVIDER SCREEN: ALERT & RESOLVE ACTIONS
    // ----------------------------------------
    const btnPAlertResolve = document.getElementById('btn-p-alert-resolve');

    btnPAlertResolve.addEventListener('click', () => {
        // Resolve request
        resolveCurrentRequest();
    });

    // Reservation time selection change listener
    const selectReservationTime = document.getElementById('select-reservation-time');
    if (selectReservationTime) {
        selectReservationTime.addEventListener('change', () => {
            state.customer.selectedTime = selectReservationTime.value;
        });
    }

    // TTS Direct input elements
    const ttsSpeakBtn = document.getElementById('btn-tts-speak');
    const ttsInputText = document.getElementById('input-tts-text');
    if (ttsSpeakBtn && ttsInputText) {
        ttsSpeakBtn.addEventListener('click', () => {
            const text = ttsInputText.value.trim();
            if (!text) {
                alert('말할 내용을 입력해 주세요.');
                return;
            }
            sendTTSMessage(text);
            ttsInputText.value = '';
        });

        ttsInputText.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                ttsSpeakBtn.click();
            }
        });
    }

    // Start Service listener (Provider tablet side)
    const pStartServiceBtn = document.getElementById('btn-p-start-service');
    if (pStartServiceBtn) {
        pStartServiceBtn.addEventListener('click', () => {
            startServiceByProvider();
        });
    }

    // Initialize clean view
    updateProviderView();

    // Home button reset shortcut on the phone mockup
    document.getElementById('btn-device-home').addEventListener('click', () => {
        if (confirm('시뮬레이션 초기 상태(로그인)로 돌아가시겠습니까?')) {
            resetSimulation();
        }
    });

    document.getElementById('reset-sim-btn').addEventListener('click', () => {
        resetSimulation();
    });
});

// TTS Speech Synthesis Assistant
function speakTTS(text) {
    if (!text) return;
    
    if ('speechSynthesis' in window) {
        // Cancel active voice speech to prevent overlapping and delay
        window.speechSynthesis.cancel();
        
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'ko-KR';
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        
        // Find Korean voice
        const voices = window.speechSynthesis.getVoices();
        const koVoice = voices.find(v => v.lang.includes('ko') || v.lang.includes('KO'));
        if (koVoice) {
            utterance.voice = koVoice;
        }
        
        window.speechSynthesis.speak(utterance);
    } else {
        console.warn("TTS is not supported in this browser.");
    }
}

// Speak and Log TTS Message to Provider Panel
// (Note: Push Bell logic has been converted to send TTS Messages)
function sendTTSMessage(message) {
    // Speak it out loud first
    speakTTS(message);
    
    // Now send to provider requests list as a special TTS log
    const id = Date.now();
    const req = {
        id,
        message: `[음성 전송] "${message}"`,
        isCustom: true,
        isTTS: true,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    };
    
    state.customer.activeRequests.push(req);
    
    // Update customer feedback banner
    const feedbackBanner = document.getElementById('c-feedback-banner');
    if (feedbackBanner) {
        feedbackBanner.className = 'feedback-banner success';
        feedbackBanner.innerHTML = `
            <span class="feedback-icon">🗣️</span>
            <span class="feedback-text">음성 '${message}' 메시지를 전송했습니다...</span>
        `;
        feedbackBanner.classList.remove('hidden');
        
        // Hide feedback banner after 3 seconds
        setTimeout(() => {
            if (state.customer.activeRequests.length === 0) {
                feedbackBanner.classList.add('hidden');
            }
        }, 3000);
    }
    
    // Refresh list on provider screen
    updateActiveRequestsList();
    
    // Sync provider overlay (latest alert pop-up)
    const pAlertOverlay = document.getElementById('p-alert-overlay');
    const pAlertNickname = document.getElementById('p-alert-nickname');
    const pAlertMessage = document.getElementById('p-alert-message');
    const btnPAlertResolve = document.getElementById('btn-p-alert-resolve');
    
    if (pAlertOverlay && pAlertNickname && pAlertMessage && btnPAlertResolve) {
        pAlertNickname.textContent = state.customer.nickname;
        pAlertMessage.textContent = `🗣️ 음성 발언: "${message}"`;
        btnPAlertResolve.dataset.resolveId = id;
        pAlertOverlay.classList.remove('hidden');
    }
}

// Enable/Disable Customer Console Controls depending on service status
function syncCustomerControls() {
    const inProgress = (state.customer.serviceStatus === 'in_progress');
    
    // Enable/disable TTS controls
    const ttsQuickButtons = document.querySelectorAll('.tts-quick-phrases .btn-tts-quick');
    ttsQuickButtons.forEach(btn => {
        btn.disabled = !inProgress;
    });
    
    const ttsText = document.getElementById('input-tts-text');
    if (ttsText) ttsText.disabled = !inProgress;
    
    const ttsSpeakBtn = document.getElementById('btn-tts-speak');
    if (ttsSpeakBtn) ttsSpeakBtn.disabled = !inProgress;
}

// Start Service action (called by provider click)
function startServiceByProvider() {
    state.customer.serviceStatus = 'in_progress';
    
    // Play sound effect
    playSound('success');
    
    // Speak notification
    speakTTS(`서비스가 시작되었습니다. 필요한 요청사항은 푸시벨 또는 음성 비서를 이용해 주세요.`);
    
    // Update customer feedback banner
    const feedbackBanner = document.getElementById('c-feedback-banner');
    if (feedbackBanner) {
        feedbackBanner.className = 'feedback-banner success';
        feedbackBanner.innerHTML = `
            <span class="feedback-icon">▶️</span>
            <span class="feedback-text">서비스가 시작되었습니다!</span>
        `;
        feedbackBanner.classList.remove('hidden');
        setTimeout(() => {
            feedbackBanner.classList.add('hidden');
        }, 3000);
    }
    
    // Update both UI views
    updateCustomerConsoleLabels();
    renderTTSButtons();
    updateProviderView();
    
    // Sync active controls
    syncCustomerControls();
}

// CUSTOMER CONSOLE LABELS DYNAMIC SYNC
// (Updates status description strings)
function updateCustomerConsoleLabels() {
    const service = state.customer.activeService;
    const isReservation = service === 'salon' || service === 'massage';
    
    const triggerText = document.querySelector('#booking-trigger-section p');
    const triggerBtn = document.getElementById('btn-request-service');
    if (triggerText && triggerBtn) {
        if (isReservation) {
            triggerText.innerHTML = '원하시는 예약 설정을 완료해 주세요.';
            triggerBtn.textContent = '예약 신청';
        } else {
            triggerText.innerHTML = '서비스 매칭을 신청해 주세요.';
            triggerBtn.textContent = '서비스 매칭 신청';
        }
    }
    
    const activeBadge = document.querySelector('#active-service-section .active-badge');
    const activeDesc = document.getElementById('active-service-desc');
    const cancelBtn = document.getElementById('btn-cancel-service');
    
    if (activeBadge && activeDesc && cancelBtn) {
        const status = state.customer.serviceStatus;
        let statusText = '';
        if (status === 'pending') {
            statusText = isReservation ? '예약 완료 (대기)' : '매칭 완료 (대기)';
        } else if (status === 'in_progress') {
            statusText = '서비스 진행 중';
        }
        activeBadge.textContent = statusText;
        
        let serviceKorean = '택시';
        if (service === 'salon') serviceKorean = '미용실';
        else if (service === 'massage') serviceKorean = '마사지';
        
        if (status === 'pending') {
            let timeStr = state.customer.selectedTime ? ` [${state.customer.selectedTime}]` : '';
            activeDesc.textContent = `${serviceKorean} 서비스 대기 중입니다.${timeStr}`;
        } else {
            activeDesc.textContent = `${serviceKorean} 서비스를 이용 중입니다.`;
        }
        
        cancelBtn.textContent = isReservation ? '예약 종료' : '이용 종료';
    }

    // Sync bells and TTS inputs state
    syncCustomerControls();
}

// SYSTEM STATE UPDATER (PROVIDER VIEW SYNC)
function updateProviderView() {
    const reservationList = document.getElementById('p-reservation-list');
    const pEmptyDetail = document.getElementById('p-empty-detail');
    const pDetailView = document.getElementById('p-detail-view');

    // If client is not matched, display empty state
    if (!state.customer.isMatched) {
        reservationList.innerHTML = `
            <div class="empty-list-msg">
                <p>현재 대기 중인 예약 고객이 없습니다.</p>
            </div>
        `;
        pEmptyDetail.className = 'welcome-box';
        pEmptyDetail.classList.add('active');
        pDetailView.classList.add('hidden');
        return;
    }

    // Customer detail displays
    pEmptyDetail.classList.remove('active');
    pDetailView.classList.remove('hidden');

    const service = state.customer.activeService;
    const isReservation = service === 'salon' || service === 'massage';

    let serviceIcon = '💇';
    let serviceLabel = '미용실 예약';
    if (service === 'taxi') {
        serviceIcon = '🚕';
        serviceLabel = '택시 서비스';
    } else if (service === 'massage') {
        serviceIcon = '💆';
        serviceLabel = '마사지 예약';
    }

    const status = state.customer.serviceStatus;
    let statusText = '';
    let badgeClass = 'active';
    let statusPillClass = 'matched';
    
    if (status === 'pending') {
        statusText = isReservation ? '예약 대기' : '매칭 대기';
        badgeClass = 'waiting';
        statusPillClass = 'waiting';
    } else {
        statusText = isReservation ? '서비스 중' : '이용 중';
        badgeClass = 'active';
        statusPillClass = 'matched';
    }

    const pMatchStatus = document.getElementById('p-match-status');
    if (pMatchStatus) {
        pMatchStatus.textContent = statusText;
        pMatchStatus.className = `status-pill ${statusPillClass}`;
    }

    // 1. Update Reservation List Sidebar
    const timeText = (isReservation && state.customer.selectedTime) ? ` [${state.customer.selectedTime}]` : '';
    reservationList.innerHTML = `
        <div class="client-card active" id="client-card-main">
            <div class="client-card-header">
                <span class="client-card-name">${state.customer.nickname}님</span>
                <span class="status-badge ${badgeClass}">${statusText}</span>
            </div>
            <span class="client-card-service">${serviceIcon} ${serviceLabel}${timeText}</span>
            <span class="client-card-pref" id="client-card-pref-preview">
                ${state.customer.talkMode === 'silent' ? '🤐 침묵 선호' : '💬 대화 선호'}
            </span>
            <div class="client-card-meta">
                <span class="client-card-mbti">${state.customer.mbti}</span>
            </div>
        </div>
    `;

    // 2. Update Customer Profile Detail Page
    document.getElementById('p-customer-name').textContent = `${state.customer.nickname} 고객님`;
    document.getElementById('p-service-type').textContent = serviceLabel;
    document.getElementById('p-customer-mbti').textContent = state.customer.mbti;
    document.getElementById('p-customer-preference').textContent = state.customer.additionalPref || '없음';

    // Show/hide reservation time info row
    const pReservationTimeRow = document.getElementById('p-reservation-time-row');
    if (isReservation) {
        if (pReservationTimeRow) {
            pReservationTimeRow.classList.remove('hidden');
            document.getElementById('p-customer-time').textContent = state.customer.selectedTime || '미정';
        }
    } else {
        if (pReservationTimeRow) pReservationTimeRow.classList.add('hidden');
    }

    // Show/hide provider Start Service Action Banner
    const pServiceActionBanner = document.getElementById('p-service-action-banner');
    if (pServiceActionBanner) {
        if (status === 'pending') {
            pServiceActionBanner.classList.remove('hidden');
        } else {
            pServiceActionBanner.classList.add('hidden');
        }
    }

    // Update Taxi Route Box
    const pTaxiRouteCard = document.getElementById('p-taxi-route-card');
    if (service === 'taxi') {
        if (pTaxiRouteCard) {
            pTaxiRouteCard.classList.remove('hidden');
            document.getElementById('p-taxi-pickup').textContent = state.customer.taxiPickup || '서울역';
            document.getElementById('p-taxi-dropoff').textContent = state.customer.taxiDropoff || '홍대입구역';
        }
    } else {
        if (pTaxiRouteCard) pTaxiRouteCard.classList.add('hidden');
    }

    // 3. AI AGENT REASONING ENGINE (DYNAMIC TIPS GENERATOR)
    const agentTipsContainer = document.getElementById('p-agent-guide-tips');
    let tipsHtml = '';

    // A. MBTI Custom Advice
    const mbti = state.customer.mbti;
    
    // B. Talk Mode Custom Advice
    if (state.customer.talkMode === 'silent') {
        tipsHtml += `
            <div class="agent-tip-item danger">
                <span class="tip-icon">🤐</span>
                <div>
                    <strong>침묵 모드 활성화</strong>
                    <p>고객이 대화 차단을 명시적으로 선호합니다. 필수 안내(안전, 서비스 필요사항) 외의 불필요한 사적 대화나 질문을 일절 삼가 주세요.</p>
                </div>
            </div>
        `;
    } else {
        const mbtiOpeners = {
            'INFJ': '차분한 차(Tea), 가벼운 문화 활동 이야기로 시작해 보세요.',
            'INFP': '좋아하는 반려동물, 문화 콘텐츠 등 편안한 주제로 가볍게 다가가세요.',
            'INTJ': '전문적인 업계 지식이나 유용한 정보 공유 위주의 소통이 효과적입니다.',
            'ISTJ': '날씨, 교통 상황, 일정 확인 등 명확하고 사실적인 주제가 좋습니다.',
            'ENFP': '최근 핫플레이스, 유행하는 트렌드 등 밝고 에너제틱하게 소통해 보세요.',
            'ESFP': '긍정적이고 유쾌한 성향입니다. 칭찬과 활발한 공감이 효과적입니다.',
            'ENFJ': '서비스 만족에 대해 경청하고 소통하며, 배려를 적극 표현하세요.',
            'ENTJ': '목적 지향적입니다. 비즈니스 대화나 유행 정보 요약 등이 효과적입니다.'
        };
        const defaultOpener = '최근 취미나 가벼운 일상 트렌드 주제로 가볍고 안전한 스몰토크를 시작하세요.';
        const opener = mbtiOpeners[mbti] || defaultOpener;

        tipsHtml += `
            <div class="agent-tip-item success">
                <span class="tip-icon">💬</span>
                <div>
                    <strong>스몰토크 모드 활성화 (MBTI: ${mbti || '미정'})</strong>
                    <p>가벼운 일상 대화가 가능합니다. 단, 다음 가이드를 따르세요: <br><em>추천 오프너: ${opener}</em></p>
                </div>
            </div>
        `;
    }

    // C. Forbidden Questions Warning Checks
    let forbiddenCount = 0;
    let forbiddenText = '';
    if (state.customer.forbidMarriage) {
        forbiddenText += '결혼/연애 여부, ';
        forbiddenCount++;
    }
    if (state.customer.forbidJob) {
        forbiddenText += '직장/연봉/회사명, ';
        forbiddenCount++;
    }
    if (forbiddenCount > 0) {
        forbiddenText = forbiddenText.slice(0, -2); // Remove trailing comma
        tipsHtml += `
            <div class="agent-tip-item danger">
                <span class="tip-icon">🚫</span>
                <div>
                    <strong>금지 질문 경고 (사생활 침해 방지)</strong>
                    <p>${forbiddenText} 관련 질문은 대화 필터에 의해 차단되었습니다. 절대 해당 화두를 꺼내지 마십시오.</p>
                </div>
            </div>
        `;
    }

    // D. Appearance Praise Toggle Advice
    if (!state.customer.allowAppearancePraise) {
        tipsHtml += `
            <div class="agent-tip-item danger">
                <span class="tip-icon">❌</span>
                <div>
                    <strong>외모 평가 및 언급 금지</strong>
                    <p>"머릿결이 거칠다", "오늘 얼굴이 좋아 보인다" 등 어떠한 미용학적/외모적 칭찬이나 평가도 사소한 마찰을 빚을 수 있으니 지양해 주십시오.</p>
                </div>
            </div>
        `;
    } else {
        tipsHtml += `
            <div class="agent-tip-item info">
                <span class="tip-icon">✨</span>
                <div>
                    <strong>외모 칭찬 허용됨</strong>
                    <p>자연스러운 스타일링 칭찬 등 긍정적이고 가벼운 피드백은 관계 만족도를 향상시킬 수 있습니다.</p>
                </div>
            </div>
        `;
    }

    agentTipsContainer.innerHTML = tipsHtml;
}

// ACTION MAP (shared helper)
const ACTION_MAP = {
    '추워요': { label: '추워요 (히터 세기 증가 / 에어컨 온도 상승 요청)', cls: 'cold', icon: '❄️' },
    '더워요': { label: '더워요 (에어컨 세기 증가 / 에어컨 온도 하향 요청)', cls: 'hot', icon: '🔥' },
    '조용히 해주세요': { label: '조용히 해주세요 (침묵 유지 및 대화 중단 요청)', cls: 'quiet', icon: '🤫' },
    '잠깐 쉬어갈게요': { label: '잠깐 쉬어갈게요 (대기/휴식 요청)', cls: 'soft', icon: '⏱️' },
    
    '물 온도 맞춰주세요': { label: '물 온도 조절 (샴푸 시 온수/냉수 조절 요청)', cls: 'down', icon: '🌡️' },
    '뜨거워요 / 아파요': { label: '뜨거워요 / 아파요 (기기 사용 시 온도/두피 통증 알림)', cls: 'strong', icon: '🩹' },
    '물이 튀어요': { label: '물이 튀어요 (샴푸 시 물튐 현상 가드 조절 요청)', cls: 'cold', icon: '🧴' },
    '의자 조절해주세요': { label: '의자 조절 (높낮이 또는 목 받침 조절 요청)', cls: 'soft', icon: '💺' },
    
    '천천히 가주세요': { label: '천천히 가주세요 (안전 운행 및 감속 운전 요청)', cls: 'soft', icon: '🚕' },
    '빨리 가주세요': { label: '빨리 가주세요 (신속 운행 및 이동 요청)', cls: 'strong', icon: '⚡' },
    '경로 변경 원해요': { label: '경로 변경 원해요 (선택 경로 또는 우회로 운행 요청)', cls: 'down', icon: '🧭' },
    '음악 꺼주세요': { label: '음악 꺼주세요 (라디오/볼륨 소거 또는 하향 요청)', cls: 'quiet', icon: '🔇' },
    
    '강하게 해주세요': { label: '강하게 해주세요 (압력 세기 강화 요청)', cls: 'strong', icon: '⚡' },
    '약하게 해주세요': { label: '약하게 해주세요 (압력 세기 감량 요청)', cls: 'soft', icon: '🍃' },
    '아파요': { label: '아파요 (통증 부위 자극 감소 및 부드러운 진행 요청)', cls: 'hot', icon: '🩹' },
    '자세가 불편해요': { label: '자세가 불편해요 (베드/쿠션 각도 또는 자세 조절 요청)', cls: 'quiet', icon: '💺' }
};

// UPDATE ACTIVE REQUESTS PANEL LIST
function updateActiveRequestsList() {
    const listContainer = document.getElementById('p-active-bell-requests');
    const reqs = state.customer.activeRequests;

    if (reqs.length === 0) {
        listContainer.innerHTML = `
            <div class="no-requests-msg">
                <p>고객의 실시간 요청 내역이 없습니다.</p>
            </div>
        `;
        return;
    }

    // Render all active requests (newest first)
    listContainer.innerHTML = reqs.slice().reverse().map(req => {
        let colorClass = 'custom';
        let icon = '✍️';
        if (!req.isCustom) {
            const info = ACTION_MAP[req.message] || { cls: 'custom', icon: '🔔' };
            colorClass = info.cls;
            icon = info.icon;
        }
        return `
            <div class="bell-alert-bar" id="req-bar-${req.id}">
                <div class="bell-alert-info">
                    <span class="bell-alert-badge ${colorClass}">${icon}</span>
                    <span class="bell-alert-text">${req.message}</span>
                    <span class="bell-alert-time">${req.time}</span>
                </div>
                <button class="btn-resolve-bell" onclick="resolveRequest(${req.id})">조치 완료</button>
            </div>
        `;
    }).join('');
}

// RESOLVE A SPECIFIC REQUEST BY ID
function resolveRequest(id) {
    const idx = state.customer.activeRequests.findIndex(r => r.id === id);
    if (idx === -1) return;

    const resolvedMsg = state.customer.activeRequests[idx].message;

    // Remove from array
    state.customer.activeRequests.splice(idx, 1);

    // Play soft confirmation ping
    playSound('success');

    // If overlay was showing this request, close it
    const overlay = document.getElementById('p-alert-overlay');
    const btn = document.getElementById('btn-p-alert-resolve');
    if (btn && parseInt(btn.dataset.resolveId) === id) {
        overlay.classList.add('hidden');
    }

    // Update provider list
    updateActiveRequestsList();

    // Show success feedback to customer
    const feedbackBanner = document.getElementById('c-feedback-banner');
    const remaining = state.customer.activeRequests.length;
    feedbackBanner.className = 'feedback-banner success';
    feedbackBanner.innerHTML = `
        <span class="feedback-icon">✅</span>
        <span class="feedback-text">제공자가 '${resolvedMsg}' 조치 완료${remaining > 0 ? ` (미처리 ${remaining}건 남음)` : ''}</span>
    `;

    // Hide banner after 3 seconds if no more requests
    setTimeout(() => {
        if (state.customer.activeRequests.length === 0) {
            feedbackBanner.classList.add('hidden');
        }
    }, 3000);
}

// RESOLVE REQUEST FROM OVERLAY BUTTON (uses data-resolve-id)
function resolveCurrentRequest() {
    const btn = document.getElementById('btn-p-alert-resolve');
    const id = btn ? parseInt(btn.dataset.resolveId) : null;
    if (id) resolveRequest(id);
}

// RESET SIMULATION BACK TO INITIAL STATE
function resetSimulation() {
    setSimulationMode('normal');
    
    // Stop speech if running
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
    }
    
    state.customer = {
        nickname: '',
        mbti: '',
        additionalPref: '',
        forbidMarriage: true,
        forbidJob: true,
        allowAppearancePraise: false,
        activeService: 'salon',
        talkMode: 'silent',
        isMatched: false,
        serviceStatus: 'idle',
        selectedTime: '',
        activeRequests: [],
        taxiPickup: '서울역',
        taxiDropoff: '홍대입구역'
    };
    state.provider.activeClientId = null;

    // Reset UI Inputs
    document.getElementById('input-nickname').value = '';
    document.getElementById('input-preference').value = '';
    document.getElementById('select-mbti').value = '';
    document.getElementById('chk-marriage').checked = true;
    document.getElementById('chk-job').checked = true;
    document.getElementById('toggle-appearance').checked = false;
    document.getElementById('btn-check-nickname').disabled = false;
    document.getElementById('btn-nickname-next').disabled = true;

    document.getElementById('input-taxi-pickup').value = '서울역';
    document.getElementById('input-taxi-dropoff').value = '홍대입구역';
    document.getElementById('select-reservation-time').value = '';
    document.getElementById('input-tts-text').value = '';
    
    document.getElementById('taxi-location-fields').classList.add('hidden');
    document.getElementById('reservation-time-fields').classList.remove('hidden'); // default salon
    
    const validationMsg = document.getElementById('nickname-validation-msg');
    validationMsg.textContent = '';
    validationMsg.className = 'validation-msg';

    // Tabs reset
    const serviceTabs = document.querySelectorAll('.service-tab');
    serviceTabs.forEach(t => t.classList.remove('active'));
    document.querySelector('.service-tab[data-service="salon"]').classList.add('active');

    // Mode reset
    document.getElementById('mode-btn-silent').classList.add('active');
    document.getElementById('mode-btn-talk').classList.remove('active');

    // Booking Section reset
    document.getElementById('booking-trigger-section').classList.remove('hidden');
    document.getElementById('active-service-section').classList.add('hidden');

    // Hide banners & overlays
    document.getElementById('c-feedback-banner').classList.add('hidden');
    document.getElementById('p-alert-overlay').classList.add('hidden');

    // Update views
    renderTTSButtons();
    updateCustomerConsoleLabels();
    updateProviderView();
    updateActiveRequestsList();

    // Transition to Screen 1
    transitionCustomerScreen('c-screen-login');
}
