import { useState } from 'react'
import NavigationBar from './components/navbar'
import HomePage from './pages/Homepage';
import LifePage from './pages/Lifepage';
import AddPage from './pages/Addpage';
import BoardPage from './pages/Boardpage';
import StatsPage from './pages/Statspage';

function App() {
  const [page, setPage] = useState("Home");

  return (
    <div className="body">
      <NavigationBar page={page} setPage={setPage} />
      <div>
        {page === "Home" && <HomePage setPage={setPage}/>}
        {page === "Life" && <LifePage/>}
        {page === "Add" && <AddPage/>}
        {page === "Board" && <BoardPage/>}
        {page === "Stats" && <StatsPage/>}
      </div>
    </div>
  )
}

export default App
