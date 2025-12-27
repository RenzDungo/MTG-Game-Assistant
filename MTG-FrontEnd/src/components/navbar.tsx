import { useState } from "react";
import { Nav, Navbar, Container } from "react-bootstrap";
interface NavigationBarProps {
    page: string;
    setPage: (page: string) => void;
}
export default function NavigationBar({setPage }: NavigationBarProps){
    const [expanded, setExpanded] = useState(false);
    const handleLinkClick = (newPage: string) => {
        setPage(newPage);
        setExpanded(false);   // ⭐ collapse navbar after click
    };
    return (
        <Navbar expand="lg" variant="dark" sticky="top" bg="dark" expanded={expanded} onToggle={() => setExpanded(!expanded)}>
            <Container>
                <Navbar.Brand className="text-white">MTG</Navbar.Brand>
                <Navbar.Toggle aria-controls="basic-navbar-nav" />
                <Navbar.Collapse id="basic-navbar-nav">
                    <Nav className="me-auto">
                        <Nav.Link className="text-white" onClick={()=> handleLinkClick("Home")}>Home</Nav.Link>
                        <Nav.Link className="text-white" onClick={()=> handleLinkClick("Life")}>Life</Nav.Link>
                        <Nav.Link className="text-white" onClick={()=> handleLinkClick("Add")}>Add</Nav.Link>
                        <Nav.Link className="text-white" onClick={()=> handleLinkClick("Board")}>Board</Nav.Link>
                        <Nav.Link className="text-white" onClick={()=> handleLinkClick("Stats")}>Stats</Nav.Link>
                    </Nav>
                </Navbar.Collapse>
            </Container>
        </Navbar>
    )
}