// ===== EDITE AQUI =====
export const RIFA = {
  titulo: "Sorteio Perfume",
  descricao: "Escolha seu número da sorte!",
  preco: "R$ 10,00",
  sorteio: "19 de dezembro",   // data mostrada ao público
  dataSorteio: "2026-12-19",   // a partir desse dia o botão Sortear é liberado
  whatsapp: "5515997083366",
  pix: "15997083366",
  admins: ["chicoparaiba1210@hotmail.com", "excellentservices.excel@gmail.com"] // se mudar, mude também em database.rules.json
};

export const firebaseConfig = {
  apiKey: "AIzaSyDXT1SVqCQt7tTrarohm-oF8dWDl1lNH-E",
  authDomain: "sorteiorifa.firebaseapp.com",
  // confira no console: Realtime Database > Dados (o endereço aparece no topo)
  databaseURL: "https://sorteiorifa-default-rtdb.firebaseio.com",
  projectId: "sorteiorifa",
  storageBucket: "sorteiorifa.firebasestorage.app",
  messagingSenderId: "520868083926",
  appId: "1:520868083926:web:34bedab85d77fb48dcf177"
};
