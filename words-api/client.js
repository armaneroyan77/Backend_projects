async function createDate(body){
    const response = await fetch('http://localhost:4000/api/words', {
        method: 'POST',

        headers: {
            'Content-Type': 'application/json'
        },

        body: JSON.stringify({
            w: 'Arman',
            tr: "Արման",
            ctx: "Arman study in picsart",
            book: "ccc.pdf"
        })}
    
    );

    if(response.status !== 201){
        throw new Error("Data creation failed!");
    }
    
    console.log("data succesfuly created!");
    
    
}
createDate(); 