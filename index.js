const express = require("express");
const path = require("path");
const http = require("http");
const fs = require("fs"); 

const app = express();
const server = http.createServer(app);
const { Server } = require("socket.io");
const io = new Server(server); 
const bcrypt = require('bcrypt'); 
const USERS_FILE = path.join(__dirname, "users.json"); 

const activeSessions = new Map();
const port = process.env.PORT || 3000;

const ITEMS_FILE = path.join(__dirname, "items.json");
const TRADES_FILE = path.join(__dirname, "trades.json");

app.use(express.static(path.join(__dirname))); 
app.use(express.json()); 

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "first.html"));
});
app.get("/api/check-nickname", (req, res) => {
  const nickname = req.query.nickname;
  fs.readFile(USERS_FILE, "utf8", (err, data) => {
    const users = err ? [] : JSON.parse(data);
    const exists = users.some(u => u.nickname === nickname);
    res.json({ exists: exists });
  });
});

app.post("/api/register", async (req, res) => {
  const { nickname, password } = req.body;

  if (!nickname || !password) {
    return res.status(400).json({ error: "닉네임과 비밀번호를 모두 입력해야 합니다." });
  }

  fs.readFile(USERS_FILE, "utf8", async (err, data) => {
    let users = err ? [] : JSON.parse(data);
    
    if (users.some(u => u.nickname === nickname)) {
      return res.status(409).json({ error: "이미 존재하는 닉네임입니다." });
    }

    try {
      const hashedPassword = await bcrypt.hash(password, 10);
      const newUser = {
        id: users.length > 0 ? Math.max(...users.map(u => u.id)) + 1 : 1,
        nickname,
        password: hashedPassword,
        joinDate: new Date().toISOString(),
      };
      
      users.push(newUser);
      fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2), "utf8", (err) => {
        if (err) {
          console.error("❌ users.json 쓰기 오류:", err);
          return res.status(500).json({ error: "회원가입 실패" });
        }
        res.status(201).json({ message: "회원가입 성공" });
      });
    } catch (e) {
      console.error("❌ 비밀번호 해싱 오류:", e);
      res.status(500).json({ error: "서버 오류 (해싱 실패)" });
    }
  });
});


app.post("/api/login", async (req, res) => {
  const { nickname, password } = req.body;

  if (!nickname || !password) {
    return res.status(400).json({ error: "닉네임과 비밀번호를 모두 입력해야 합니다." });
  }

  fs.readFile(USERS_FILE, "utf8", async (err, data) => {
    if (err) return res.status(500).json({ error: "사용자 데이터 로드 실패" });

    const users = JSON.parse(data);
    const user = users.find(u => u.nickname === nickname);

    if (!user) {
      return res.status(401).json({ error: "닉네임 또는 비밀번호가 올바르지 않습니다." });
    }

    try {
      const isMatch = await bcrypt.compare(password, user.password);

      if (isMatch) {
        const token = Math.random().toString(36).substring(2, 15);
        activeSessions.set(token, user.nickname);
        
        res.json({ message: "로그인 성공", nickname: user.nickname, token });
      } else {
        res.status(401).json({ error: "닉네임 또는 비밀번호가 올바르지 않습니다." });
      }
    } catch (e) {
      console.error("❌ 비밀번호 비교 오류:", e);
      res.status(500).json({ error: "서버 오류 (비교 실패)" });
    }
  });
});

app.post("/api/logout", (req, res) => {
    const token = req.body.token;
    if (token && activeSessions.has(token)) {
        activeSessions.delete(token);
        res.json({ message: "로그아웃 성공" });
    } else {
        res.status(400).json({ error: "유효하지 않은 토큰입니다." });
    }
});
app.get("/search", (req, res) => {
  const query = (req.query.q || "").toLowerCase().trim();

  fs.readFile(ITEMS_FILE, "utf8", (err, data) => {
    if (err) {
      console.error("❌ items.json 읽기 오류:", err);
      return res.status(500).json({ error: "서버 오류" });
    }
    const items = JSON.parse(data);
    const results = items.filter(item =>
       item.name.toLowerCase().startsWith(query) 
    );
    res.json(results);
  });
});
app.get("/api/my-trades", (req, res) => {
  const username = req.query.username;

  if (!username) {
    return res.status(400).json({ error: "사용자 이름이 누락되었습니다." });
  }

  fs.readFile(TRADES_FILE, "utf8", (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') { 
        return res.json([]);
      }
      console.error("❌ trades.json 읽기 오류:", err);
      return res.status(500).json({ error: "서버 오류" });
    }
    const trades = JSON.parse(data);
    
    const myTrades = trades.filter(trade => 
      trade.seller === username || trade.buyer === username
    );
    
    res.json(myTrades);
  });
});
app.get("/items", (req, res) => {
  const { category, subcategory } = req.query;

  const categoryRanges = {
    "공용": {
      "귀고리": [1,27], "망토": [28,57], "한손검": [58,64], "두손검": [65,66], "한손도끼": [67,68], "한손둔기": [69,75], "창": [76,77], "폴암": [78,85], "단검": [86,88], "모자": [89,118], "장갑": [119,119], "신발": [120,138], "전신": [139,140], "상의": [141,151], "하의": [152,160], "방패": [161,162],
    },
    "전사": {
      "한손검": [163,178], "두손검": [179,195], "한손도끼": [196,209], "두손도끼": [210,224], "한손둔기": [225,239], "두손둔기": [240,255], "창": [256,267], "폴암": [268,281], "모자": [282,329], "장갑": [330,361], "신발": [362,401], "전신": [402,426], "상의": [427,485], "하의": [486,544], "방패": [545,569],
    },
    "법사": {
      "완드": [570,581], "스태프": [582,596], "모자": [597,646], "장갑": [647,681], "신발": [682,727], "전신": [728,802], "상의": [803,822], "하의": [823,840], "방패": [841,842],
    },
    "궁수": {
      "활": [843,863], "석궁": [864,882], "모자": [883,938], "장갑": [939,974], "신발": [975,1020], "전신": [1021,1062], "상의": [1063,1106], "하의": [1107,1139],
    },
    "도적": {
      "단검": [1140,1166], "아대": [1167,1198], "모자": [1199,1257], "장갑": [1258,1290], "신발": [1291,1336], "전신": [1337,1347], "상의": [1348,1419], "하의": [1420,1495], "방패": [1496,1498], "표창": [1499,1510]
    },
  };

  const range = categoryRanges[category]?.[subcategory];
  if (!range) return res.json([]);

  const [start, end] = range;

  fs.readFile(ITEMS_FILE, "utf8", (err, data) => {
    if (err) {
      console.error("❌ items.json 읽기 오류:", err);
      return res.status(500).json({ error: "서버 오류" });
    }

    const items = JSON.parse(data);
    const filtered = items.filter(item => item.id >= start && item.id <= end);
    res.json(filtered);
  });
});

app.get("/api/item-info", (req, res) => {
  const itemId = parseInt(req.query.id);

  if (isNaN(itemId)) {
    return res.status(400).json({ error: "유효하지 않은 아이템 ID입니다." });
  }

  fs.readFile(ITEMS_FILE, "utf8", (err, data) => {
    if (err) {
      console.error("❌ items.json 읽기 오류:", err);
      return res.status(500).json({ error: "서버 오류" });
    }
    const items = JSON.parse(data);
    const item = items.find(i => i.id === itemId);

    if (item) {
      res.json(item);
    } else {
      res.status(404).json({ error: "아이템을 찾을 수 없습니다." });
    }
  });
});

app.get("/api/trades", (req, res) => {
  const itemId = parseInt(req.query.itemId);

  if (isNaN(itemId)) {
    return res.status(400).json({ error: "유효하지 않은 아이템 ID입니다." });
  }

  fs.readFile(TRADES_FILE, "utf8", (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') { 
        return res.json([]);
      }
      console.error("❌ trades.json 읽기 오류:", err);
      return res.status(500).json({ error: "서버 오류" });
    }
    const trades = JSON.parse(data);
    const filteredTrades = trades.filter(trade => trade.itemId === itemId);
    res.json(filteredTrades);
  });
});


app.post("/api/post-trade", (req, res) => {
  const newTrade = req.body; 

  if (!newTrade.itemId || !newTrade.type || !newTrade.price || (!newTrade.seller && !newTrade.buyer)) {
    return res.status(400).json({ error: "필수 거래 정보가 누락되었습니다." });
  }


  fs.readFile(TRADES_FILE, "utf8", (err, data) => {
    let trades = [];
    if (!err) { 
      trades = JSON.parse(data);
    } else if (err.code !== 'ENOENT') { 
      console.error("❌ trades.json 읽기 오류:", err);
      return res.status(500).json({ error: "서버 오류" });
    }

    const newId = trades.length > 0 ? Math.max(...trades.map(trade => trade.id || 0)) + 1 : 1;
    newTrade.id = newId; 

    trades.push(newTrade); 

    fs.writeFile(TRADES_FILE, JSON.stringify(trades, null, 2), "utf8", (err) => {
      if (err) {
        console.error("❌ trades.json 쓰기 오류:", err);
        return res.status(500).json({ error: "거래 정보 저장 실패" });
      }
      res.status(201).json({ message: "거래가 성공적으로 등록되었습니다.", trade: newTrade });
    });
  });
});

app.delete("/api/trade/:id", (req, res) => {
  const tradeId = parseInt(req.params.id); 

  if (isNaN(tradeId)) {
    return res.status(400).json({ error: "유효하지 않은 거래 ID입니다." });
  }

  fs.readFile(TRADES_FILE, "utf8", (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') {
        return res.status(404).json({ error: "삭제할 거래가 없습니다." });
      }
      console.error("❌ trades.json 읽기 오류:", err);
      return res.status(500).json({ error: "서버 오류" });
    }

    let trades = JSON.parse(data);
    const initialLength = trades.length;
    trades = trades.filter(trade => trade.id !== tradeId); 

    if (trades.length === initialLength) {
      return res.status(404).json({ error: "삭제할 거래를 찾을 수 없습니다." });
    }

    fs.writeFile(TRADES_FILE, JSON.stringify(trades, null, 2), "utf8", (err) => {
      if (err) {
        console.error("❌ trades.json 쓰기 오류:", err);
        return res.status(500).json({ error: "거래 정보 업데이트 실패" });
      }
      res.status(200).json({ message: "거래가 성공적으로 삭제되었습니다." });
    });
  });
});

server.listen(port, () => {
  console.log(`✅ 서버 실행 중: http://localhost:${port}`);
});