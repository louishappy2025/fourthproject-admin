<template>
  <main class="home">
    <p class="greeting">新年快乐</p>
  </main>
</template>

<style scoped>
.home {
  min-height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background:
    radial-gradient(circle at 50% 42%, rgba(255, 214, 120, 0.28), transparent 36%),
    linear-gradient(180deg, #8e1528 0%, #6d1020 48%, #4d0c18 100%);
}

.greeting {
  margin: 0;
  color: #f6d98a;
  font-family: "Songti SC", "STSong", "SimSun", serif;
  font-size: clamp(40px, 10vw, 72px);
  font-weight: 700;
  letter-spacing: 0.18em;
  line-height: 1.2;
  text-indent: 0.18em;
  text-shadow: 0 8px 24px rgba(40, 0, 8, 0.35);
}
</style>
