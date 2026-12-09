# Rifa do Perfume (00 a 99)

Site estático: não precisa instalar nada nem fazer build.

## 1. Firebase (console.firebase.google.com, projeto rifaperfume)
1. **Realtime Database** > criar banco (se ainda não existir) > aba **Regras** >
   cole o conteúdo de `database.rules.json` > **Publicar**.
2. **Authentication** > Começar > Método de login > **Google** > Ativar.

## 2. GitHub e Vercel
1. Descompacte o zip e envie os arquivos para um repositório (index.html na raiz).
2. Na Vercel: Add New > Project > importe o repositório > Framework "Other" > Deploy.

## 3. Autorizar o domínio (sem isso o login falha)
Firebase > Authentication > Configurações > Domínios autorizados >
adicione o seu domínio, ex.: `minha-rifa.vercel.app` (sem https://).

## 4. Personalizar
Título, descrição e preço ficam em `config.js`.

## Como funciona
- A pessoa escolhe o número, informa nome e telefone e o número fica **reservado** (amarelo).
- Aparece o Pix e o botão que abre o WhatsApp com a comanda pronta (ela precisa tocar em enviar).
- Ao abrir o link da comanda logado como chicoparaiba1210@gmail.com, o número vira **pago** (verde).
  **Confira o Pix no banco antes de tocar no link.**
- No painel dá para ver os compradores, confirmar ou liberar números (ex.: quem não pagou).
