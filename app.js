const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { Sequelize, DataTypes } = require("sequelize");

const app = express();
const PORT = 3000;

const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: path.join(__dirname, 'database.sqlite'),
  logging: false
});

const File = sequelize.define('File', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  filename: {
    type: DataTypes.STRING,
    allowNull: false
  },
  originalname: {
    type: DataTypes.STRING,
    allowNull: false
  },
  filePath: {
    type: DataTypes.STRING,
    allowNull: true
  },
  fileType: {
    type: DataTypes.ENUM('text', 'image', 'video', 'file'),
    allowNull: false,
    defaultValue: 'file'
  },
  uploadDate: {
    type: DataTypes.DATE,
    defaultValue: Sequelize.NOW
  }
}, {
  tableName: 'files',
  timestamps: false
});

const uploadDir = "uploads";
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    cb(null, file.originalname);
  }
});

const upload = multer({ storage: storage });

app.use(express.static(__dirname));
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.post("/upload", upload.single("filedata"), async (req, res) => {
  try {
    if (!req.file) {
      return res.send(`
        <h1>Ошибка: файл не выбран</h1>
        <a href="/">Вернуться</a>
      `);
    }

    const filename = req.file.filename;
    const originalname = req.file.originalname;
    const filePath = req.file.path;
    
    let fileType = 'file';
    if (req.file.mimetype.startsWith('image/')) {
      fileType = 'image';
    } else if (req.file.mimetype.startsWith('video/')) {
      fileType = 'video';
    } else if (req.file.mimetype.startsWith('text/')) {
      fileType = 'text';
    }

    const fileRecord = await File.create({
      filename: filename,
      originalname: originalname,
      filePath: filePath,
      fileType: fileType,
      uploadDate: new Date()
    });

    res.send(`
      <!DOCTYPE html>
      <html>
      <head>
          <meta charset="UTF-8">
          <title>Файл загружен</title>
      </head>
      <body>
          <h1>Файл "${originalname}" успешно загружен!</h1>
          <p>Тип файла: ${fileType}</p>
          <p>ID в базе данных: ${fileRecord.id}</p>
          <a href="/">Вернуться к загрузке</a> | 
          <a href="/files">Посмотреть все файлы</a>
      </body>
      </html>
    `);
    
  } catch (error) {
    console.error("Ошибка при загрузке файла:", error);
    res.send(`
      <h1>Ошибка сервера при загрузке файла</h1>
      <a href="/">Вернуться</a>
    `);
  }
});

app.get("/files", async (req, res) => {
  try {
    const files = await File.findAll({
      order: [['uploadDate', 'DESC']]
    });

    let html = `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <title>Список файлов</title>
    </head>
    <body>
        <h1>Список загруженных файлов</h1>
        <p>Всего файлов: ${files.length}</p>
    `;
    
    if (files.length === 0) {
      html += "<p>Нет загруженных файлов</p>";
    } else {
      html += `
        <table>
          <tr>
            <th>ID</th>
            <th>Оригинальное имя</th>
            <th>Тип файла</th>
            <th>Имя на сервере</th>
            <th>Дата загрузки</th>
            <th>Путь</th>
          </tr>
      `;
      
      files.forEach(file => {
        const typeClass = `type-${file.fileType}`;
        html += `
          <tr>
            <td>${file.id}</td>
            <td>${file.originalname}</td>
            <td class="${typeClass}">${file.fileType}</td>
            <td>${file.filename}</td>
            <td>${new Date(file.uploadDate).toLocaleString()}</td>
            <td>${file.filePath}</td>
          </tr>
        `;
      });
      
      html += "</table>";
    }
    
    html += `<br><a href="/">Вернуться к загрузке</a>`;
    html += `</body></html>`;
    
    res.send(html);
    
  } catch (error) {
    console.error("Ошибка при получении файлов:", error);
    res.send(`
      <h1>Ошибка при получении списка файлов</h1>
      <a href="/">Вернуться</a>
    `);
  }
});

sequelize.sync()
  .then(() => {
    console.log("База данных подключена и синхронизирована");
    
    app.listen(PORT, () => {
      console.log(`Сервер запущен на http://localhost:${PORT}`);
    });
  })
  .catch(err => {
    console.error("Ошибка подключения к базе данных:", err);
  });