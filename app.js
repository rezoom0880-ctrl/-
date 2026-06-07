import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import {
  getDatabase,
  ref,
  set,
  update,
  push,
  onValue,
  onChildAdded,
  get,
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDoAhiInx7LIThj6L10l7QY_Qp81LrbOEw",
  authDomain: "hakoniwa-a621a.firebaseapp.com",
  databaseURL: "https://hakoniwa-a621a-default-rtdb.firebaseio.com",
  projectId: "hakoniwa-a621a",
  storageBucket: "hakoniwa-a621a.firebasestorage.app",
  messagingSenderId: "298749736099",
  appId: "1:298749736099:web:2ad819c5cddf5443983b16",
  measurementId: "G-4QFKB40Q2Y"
};

const firebaseApp = initializeApp(firebaseConfig);
const db = getDatabase(firebaseApp);

const setupGrid = document.getElementById("setup-grid");
const guessGrid = document.getElementById("guess-grid");
const selectedPosition = document.getElementById("selected-position");
const resetButton = document.getElementById("reset-position");
const createRoomButton = document.getElementById("create-room");
const joinRoomButton = document.getElementById("join-room");
const roomIdInput = document.getElementById("room-id");
const roomCodeText = document.getElementById("room-code");
const connectionStatus = document.getElementById("connection-status");
const gameStatus = document.getElementById("game-status");
const logArea = document.getElementById("log");

let myPosition = null;
let peerConnection = null;
let dataChannel = null;
let isHost = false;
let isConnected = false;
let canAct = false;
let myTurn = false;
let guessState = new Array(9).fill(null);
let roomId = "";
let answerUnsubscribe = null;
let candidateUnsubscribe = null;
let localCandidatesRef = null;

function log(message) {
  const line = document.createElement("div");
  line.textContent = message;
  logArea.appendChild(line);
  logArea.scrollTop = logArea.scrollHeight;
}

function renderSetupBoard() {
  setupGrid.innerHTML = "";
  for (let i = 0; i < 9; i += 1) {
    const cell = document.createElement("button");
    cell.className = "cell";
    cell.dataset.index = i;
    cell.textContent = i + 1;
    if (myPosition === i) cell.classList.add("selected");
    cell.addEventListener("click", () => choosePosition(i));
    setupGrid.appendChild(cell);
  }
}

function renderGuessBoard() {
  guessGrid.innerHTML = "";
  for (let i = 0; i < 9; i += 1) {
    const cell = document.createElement("button");
    cell.className = "cell";
    cell.dataset.index = i;
    cell.textContent = i + 1;
    if (guessState[i] === "miss") cell.classList.add("miss");
    if (guessState[i] === "hit") cell.classList.add("hit");
    if (canAct && myTurn && guessState[i] !== "hit") {
      cell.addEventListener("click", () => makeGuess(i));
    }
    guessGrid.appendChild(cell);
  }
}

function choosePosition(index) {
  if (isConnected) return;
  myPosition = index;
  selectedPosition.textContent = `${index + 1} 番のマス`;
  renderSetupBoard();
}

function resetSelection() {
  if (isConnected) return;
  myPosition = null;
  selectedPosition.textContent = "未選択";
  renderSetupBoard();
}

function updateStatus() {
  connectionStatus.textContent = isConnected ? "接続済み" : "接続待ち";
  gameStatus.textContent = myPosition === null ? "自分の位置を選択してください" : isConnected ? myTurn ? "あなたのターン" : "相手のターン" : "接続待機中";
}

function setButtonsState() {
  createRoomButton.disabled = myPosition === null || isConnected;
  joinRoomButton.disabled = myPosition === null || isConnected;
  roomIdInput.disabled = isConnected;
}

function cleanupConnection() {
  if (peerConnection) {
    peerConnection.close();
    peerConnection = null;
  }
  if (answerUnsubscribe) {
    answerUnsubscribe();
    answerUnsubscribe = null;
  }
  if (candidateUnsubscribe) {
    candidateUnsubscribe();
    candidateUnsubscribe = null;
  }
  dataChannel = null;
  isConnected = false;
  canAct = false;
  myTurn = false;
  localCandidatesRef = null;
}

function createPeerConnection() {
  cleanupConnection();
  peerConnection = new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
  });

  peerConnection.addEventListener("icecandidate", async (event) => {
    if (!event.candidate || !localCandidatesRef) return;
    await push(localCandidatesRef, event.candidate.toJSON());
  });

  peerConnection.addEventListener("connectionstatechange", () => {
    if (!peerConnection) return;
    const state = peerConnection.connectionState;
    log(`接続状態: ${state}`);
    if (state === "connected") {
      isConnected = true;
      updateStatus();
      setButtonsState();
    }
  });

  peerConnection.addEventListener("datachannel", (event) => {
    dataChannel = event.channel;
    setupDataChannel();
  });
}

function setupDataChannel() {
  if (!dataChannel) return;

  dataChannel.onopen = () => {
    log("データチャネル接続完了。");
    isConnected = true;
    canAct = true;
    myTurn = isHost;
    if (isHost) {
      log("ホストは先攻です。");
    }
    updateStatus();
    renderGuessBoard();
    setButtonsState();
  };

  dataChannel.onmessage = (event) => {
    const message = JSON.parse(event.data);
    handleRemoteMessage(message);
  };

  dataChannel.onclose = () => {
    log("データチャネルが閉じられました。");
    isConnected = false;
    canAct = false;
    updateStatus();
    setButtonsState();
  };
}

function handleRemoteMessage(message) {
  if (message.type === "guess") {
    const hit = message.index === myPosition;
    dataChannel.send(JSON.stringify({ type: "guessResult", index: message.index, hit }));
    log(`相手が ${message.index + 1} 番を爆破${hit ? "してヒット！" : "してミスでした。"}`);
    if (hit) {
      gameStatus.textContent = "相手の勝利です。";
      canAct = false;
      renderGuessBoard();
      return;
    }
    myTurn = true;
    updateStatus();
    renderGuessBoard();
  }

  if (message.type === "guessResult") {
    guessState[message.index] = message.hit ? "hit" : "miss";
    log(`あなたの爆破 ${message.index + 1} は ${message.hit ? "ヒット！勝利です！" : "ミスでした。"}`);
    if (message.hit) {
      gameStatus.textContent = "あなたの勝利です！";
      canAct = false;
      renderGuessBoard();
      return;
    }
    myTurn = false;
    updateStatus();
    renderGuessBoard();
  }
}

async function makeGuess(index) {
  if (!dataChannel || dataChannel.readyState !== "open") return;
  if (!myTurn) return;
  dataChannel.send(JSON.stringify({ type: "guess", index }));
  log(`あなたは ${index + 1} 番を爆破しました。結果を待っています...`);
}

function randomRoomId() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function listenForAnswer(roomId) {
  const answerRef = ref(db, `rooms/${roomId}/answer`);
  answerUnsubscribe = onValue(answerRef, async (snapshot) => {
    const answer = snapshot.val();
    if (!answer || !peerConnection || peerConnection.remoteDescription) return;
    await peerConnection.setRemoteDescription(answer);
    log("Answer を受信しました。接続を待っています...");
  });
}

function listenForRemoteCandidates(remotePath) {
  candidateUnsubscribe = onChildAdded(remotePath, async (snapshot) => {
    const candidate = snapshot.val();
    if (!candidate || !peerConnection) return;
    try {
      await peerConnection.addIceCandidate(candidate);
    } catch (error) {
      console.warn("ICE candidate の追加に失敗しました:", error);
    }
  });
}

async function createRoom() {
  if (myPosition === null) {
    alert("先に自分の開始位置を選んでください。");
    return;
  }

  isHost = true;
  roomId = randomRoomId();
  roomIdInput.value = roomId;
  roomCodeText.textContent = `ルームID: ${roomId}`;

  createPeerConnection();
  dataChannel = peerConnection.createDataChannel("game");
  setupDataChannel();

  localCandidatesRef = ref(db, `rooms/${roomId}/candidates/host`);
  const remoteCandidatesRef = ref(db, `rooms/${roomId}/candidates/guest`);
  listenForRemoteCandidates(remoteCandidatesRef);

  const offer = await peerConnection.createOffer();
  await peerConnection.setLocalDescription(offer);

  await set(ref(db, `rooms/${roomId}`), {
    offer: { type: offer.type, sdp: offer.sdp },
    hostPosition: myPosition,
    createdAt: Date.now(),
  });

  listenForAnswer(roomId);
  log(`ルーム ${roomId} を作成しました。相手にルームIDを共有してください。`);
  setButtonsState();
}

async function joinRoom() {
  if (myPosition === null) {
    alert("先に自分の開始位置を選んでください。");
    return;
  }

  const targetRoomId = roomIdInput.value.trim().toUpperCase();
  if (!targetRoomId) {
    alert("参加するルームIDを入力してください。");
    return;
  }

  roomId = targetRoomId;
  roomCodeText.textContent = `ルームID: ${roomId}`;
  isHost = false;

  const roomSnapshot = await get(ref(db, `rooms/${roomId}`));
  const roomData = roomSnapshot.val();
  if (!roomData || !roomData.offer) {
    alert("指定されたルームが存在しないか、ホストがまだ準備できていません。" );
    return;
  }

  createPeerConnection();
  localCandidatesRef = ref(db, `rooms/${roomId}/candidates/guest`);
  const remoteCandidatesRef = ref(db, `rooms/${roomId}/candidates/host`);
  listenForRemoteCandidates(remoteCandidatesRef);

  await peerConnection.setRemoteDescription(roomData.offer);
  const answer = await peerConnection.createAnswer();
  await peerConnection.setLocalDescription(answer);

  await update(ref(db, `rooms/${roomId}`), {
    answer: { type: answer.type, sdp: answer.sdp },
    guestPosition: myPosition,
  });

  log(`ルーム ${roomId} に参加しました。接続を待っています...`);
  setButtonsState();
}

function attachEvents() {
  resetButton.addEventListener("click", resetSelection);
  createRoomButton.addEventListener("click", createRoom);
  joinRoomButton.addEventListener("click", joinRoom);
  roomIdInput.addEventListener("input", setButtonsState);
}

function init() {
  renderSetupBoard();
  renderGuessBoard();
  attachEvents();
  updateStatus();
  setButtonsState();
}

init();
