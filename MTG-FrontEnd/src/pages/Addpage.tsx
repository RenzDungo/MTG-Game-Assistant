import { useEffect, useState } from "react";
import { useLobby } from "../LobbyContext";
import {Container, Row, Col, Card, Image, Button} from "react-bootstrap";
import {socket} from "../socket"

const API_BASE = import.meta.env.VITE_API_URL;
interface Card {
  id: string;
  name: string;
  image_small: string;
  image_large: string;
  faces?: { small: string; large: string }[]; // multi-face support
  power: string | null;
  toughness: string | null;
  multiverse_ids: number[];
  prints_search_uri: string;
  flavor_name: string;
}
export default function AddPage(){
    const {player,players,setPlayer} = useLobby();
    //State for searchText
    const[searchText,setSearchText] =useState("")
    //State for Suggestions
    const[suggestions,setSuggestions]=useState<string[]>([])
    //State for holding Printings
    const[cardprintings,setCardPrintings] =useState<Card[]>([])
    //State for Adding Card to DB
    const[selectedPrinting, setSelectedPrinting] = useState<Card | null>(null)
    //State for Locking Suggestions
    const[searching,setSearching] = useState(true);
    //Handler for Changing Players
    function goToNextPlayer() {
        if (!player || players.length === 0) return;

        const index = players.findIndex(p => p.id === player.id);
        const nextIndex = (index + 1) % players.length; // wraps around
        setPlayer(players[nextIndex]);
    }

    function goToPrevPlayer() {
        if (!player || players.length === 0) return;

        const index = players.findIndex(p => p.id === player.id);
        const prevIndex = (index - 1 + players.length) % players.length; // wraps around
        setPlayer(players[prevIndex]);
    }
    //Autocomplete function for card search
    async function autocompleteCard(query:string): Promise<string[]> {
        if (!query || query.length < 3) return [];
        try{
            const res =await fetch(`https://api.scryfall.com/cards/autocomplete?q=${encodeURIComponent(query)}`)
        const data = await res.json();
        return data.object === "catalog" ? data.data : [];
        } catch {return[]}
    }
    //Function to get all printings for a specific card
    async function getAllPrintings(uri:string) {
        try{
            const res = await fetch(uri);
            const data = await res.json();
            if (data.object === "error") return;
            const printings: Card[] = [];

      data.data.forEach((c: any) => {
        // Single-faced card
        if (c.image_uris) {
          printings.push({
            id: c.id,
            name: c.name,
            image_small: c.image_uris.small ?? "",
            image_large: c.image_uris.large ?? "",
            faces: undefined,
            power: c.power ?? null,
            toughness: c.toughness ?? null,
            multiverse_ids: c.multiverse_ids ?? [],
            prints_search_uri: c.prints_search_uri,
            flavor_name: c.flavor_name ?? "",
          });
        }

        // Multi-faced card
        if (c.card_faces) {
          const faces = c.card_faces
            .filter((f: any) => f.image_uris)
            .map((f: any) => ({
              small: f.image_uris.small ?? "",
              large: f.image_uris.large ?? "",
            }));

          printings.push({
            id: c.id,
            name: c.name,
            image_small: faces[0]?.small || "",
            image_large: faces[0]?.large || "",
            faces,
            power: c.power ?? null,
            toughness: c.toughness ?? null,
            multiverse_ids: c.multiverse_ids ?? [],
            prints_search_uri: c.prints_search_uri,
            flavor_name: c.flavor_name ?? "",
          });
        }
      });
        setCardPrintings(printings)
        } catch (err) {console.error("Scryfall Error:",err)}
    }
        async function getCardbyScryfall(cardname:string) {
        try {
            const res = await fetch(`https://api.scryfall.com/cards/named?exact=${cardname}`)
            const data = await res.json()
            if (data.object === "error") return;
            getAllPrintings(data.prints_search_uri)
        } catch{}
    }

    //Function to add Cards to Player in the Database
    async function addCardtoPlayer(playerId: number, cardid:string){
        if (!playerId || !cardid) {
            console.error("Parameters not met")
            return;
        }
        await fetch(`${API_BASE}/api/card/players/${playerId}/addcard`, 
            {
                method:"POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({cardid}) //DB automatically uses Scryfall to find card and add it
            }
        )
        setSuggestions([])
        setCardPrintings([])
    }
    useEffect(()=>{
        if (!searching) return;
        const timer = setTimeout(async()=>{
            if (searchText.length >=3) {
                setSuggestions(await autocompleteCard(searchText));
            } else {setSuggestions([])}
        },200); return () => clearTimeout(timer)
    },[searchText])

    
    useEffect(()=>{
        const handleCardAdded=()=>{
        }
        socket.on("cardAdded",handleCardAdded)
        return ()=>{
            socket.off("cardAdded",handleCardAdded)
        }
    })
    return(
        <Container className="pt-5">
            <Row>
                <Col>
                    <h3>Search Cards</h3>
                </Col>
            </Row>
            <Row className="pb-5">
                <Row>
                    <Col>
                        <input
                        type="text"
                        placeholder="Search Card . . ."
                        value={searchText}
                        onChange={(e)=> {setSearching(true); setSearchText(e.target.value)}}
                        style={{width:"100%"}}
                        />
                    </Col>
                </Row>
                {suggestions.length > 0 && (
                    <Row
                        className="g-2"
                        style={{ maxHeight: "300px", overflowY: "auto" }}
                    >
                        {suggestions.map((name) => (
                        <Col xs={12} key={name}>
                            <Card
                            bg="dark"
                            text="white"
                            onClick={() => {
                                setSearchText(name);
                                setSuggestions([]);
                                getCardbyScryfall(name);
                                setSearching(false);
                            }}
                            >
                            <Card.Body className="py-2">
                                {name}
                            </Card.Body>
                            </Card>
                        </Col>
                        ))}
                    </Row>
                )}
            </Row>
            
            <Row
                className="g-2 pt-5 flex-nowrap overflow-auto"
                style={{ whiteSpace: "nowrap", height:"28rem"}}
            >
            {cardprintings.map((c)=> (
                <Col xs={4} sm={3} md={2} lg={2} xl={2} key={c.id} className="text-center">
                    <Image
                    src={c.image_large || c.faces?.[0]?.large}
                    alt={c.name}
                    onClick={() => setSelectedPrinting(c)}
                    className={`printing-card ${selectedPrinting?.id === c.id ? "active" : ""}`}
                    style={{
                        height: "auto",
                        width: "100%",
                        objectFit: "contain",   // no cropping!
                        }}
                    fluid/>
                </Col>
            ))}
            </Row>
            {player && selectedPrinting &&
            <Row>
                <Col>
                    <Button
                    onClick={()=>{addCardtoPlayer(player.id, selectedPrinting.id)}}
                    >
                        Add Card
                    </Button>
                </Col>
            </Row>
            }
            { player &&
            <Row>
                <Col>
                    <Button onClick={()=> goToPrevPlayer()}>Prev Player</Button>
                </Col>
                <Col>
                    Player: {player.name}
                </Col>
                <Col>
                    <Button onClick={()=> goToNextPlayer()}> Next Player</Button>
                </Col>
            </Row>
            }
        </Container>
    )
}