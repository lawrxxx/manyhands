// Proves the core mechanism for a grant milestone: the funder creates it in
// realm A (registry) and locks the grant there; the reviewer approves it in
// realm B (verification), which reports to A through a cross-realm call; the
// grantee completes it in realm C (completion), which reports to A through
// another cross-realm call, and A pays the grant to the grantee. Each realm
// keeps its own state.

// PKGPATH: gno.land/r/manyhands/scenarios
package scenarios

import (
	"chain"
	"chain/banker"
	"testing"

	"gno.land/r/manyhands/completion"
	"gno.land/r/manyhands/registry"
	"gno.land/r/manyhands/verification"
)

const (
	alice address = "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5" // funder
	bob   address = "g1w4ek2u33ta047h6lta047h6lta047h6ldvdwpn" // reviewer
	carol address = "g1asqunlt68e9actkdwya7524znq7e2829s4ls6f" // grantee
)

var registryAddr = chain.PackageAddress("gno.land/r/manyhands/registry")

// deposit simulates the coins a funder sends with registry.Create: the
// send envelope the realm reads, and the coins arriving at its address.
func deposit(from address, amount int64) {
	coins := chain.Coins{{"ugnot", amount}}
	testing.SetOriginCaller(from)
	testing.SetOriginSend(coins)
	testing.IssueCoins(registryAddr, coins)
}

func balance(addr address) int64 {
	return banker.NewReadonlyBanker().GetCoins(addr).AmountOf("ugnot")
}

func main(cur realm) {
	grantee := carol

	// 1. Alice creates a milestone in realm A, locking 5 GNOT for the
	//    grantee, with Bob as reviewer.
	deposit(alice, 5_000_000)
	testing.SetRealm(testing.NewUserRealm(alice))
	id := registry.Create(cross(cur), "Milestone 1: testnet launch", "Deploy and document v1", grantee, bob, 30)
	println("A created:", id, registry.StatusOf(id), registry.CreatorOf(id) == alice, registry.VerifierOf(id) == bob, registry.GranteeOf(id) == grantee)
	println("escrow:", registry.AmountOf(id), "| registry holds:", balance(registryAddr), "| Holdings():", registry.Holdings(), "| grantee has:", balance(grantee))
	println("B has decision:", verification.HasDecision(id), "| C completed:", completion.IsCompleted(id))

	// 2. Bob approves through realm B, which reports to realm A. No funds move.
	testing.SetRealm(testing.NewUserRealm(bob))
	verification.Approve(cross(cur), id, "looks good")
	println("B approved:", verification.IsApproved(id), "| A status:", registry.StatusOf(id), "| registry holds:", balance(registryAddr))
	println(verification.DecisionJSON(id))

	// 3. The grantee completes through realm C, which reports to realm A;
	//    A releases the grant to the grantee in the same call.
	testing.SetRealm(testing.NewUserRealm(grantee))
	completion.Complete(cross(cur), id)
	println("C completed:", completion.IsCompleted(id), "| A status:", registry.StatusOf(id))
	println("registry holds:", balance(registryAddr), "| grantee has:", balance(grantee))
	println(completion.CompletionJSON(id))

	// The registry's activity log names the realm that made each change.
	println(registry.WorkflowJSON(id))
	println(registry.EventsJSON(id, 0, 10))
	println(registry.StatsJSON())
}

// Output:
// A created: 1 awaiting_verification true true true
// escrow: 5000000 | registry holds: 5000000 | Holdings(): 5000000 | grantee has: 0
// B has decision: false | C completed: false
// B approved: true | A status: approved | registry holds: 5000000
// {"workflowId":1,"approved":true,"verifier":"g1w4ek2u33ta047h6lta047h6lta047h6ldvdwpn","note":"looks good","height":123,"time":1234567890}
// C completed: true | A status: completed
// registry holds: 0 | grantee has: 5000000
// {"workflowId":1,"completedBy":"g1asqunlt68e9actkdwya7524znq7e2829s4ls6f","height":123,"time":1234567890}
// {"id":1,"ref":"MS-0001","title":"Milestone 1: testnet launch","description":"Deploy and document v1","creator":"g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5","grantee":"g1asqunlt68e9actkdwya7524znq7e2829s4ls6f","verifier":"g1w4ek2u33ta047h6lta047h6lta047h6ldvdwpn","amount":5000000,"settlement":"paid","status":"completed","createdAt":123,"createdTime":1234567890,"updatedAt":123,"reviewBy":1237159890}
// [{"kind":"completed","workflowId":1,"actor":"g1asqunlt68e9actkdwya7524znq7e2829s4ls6f","realm":"gno.land/r/manyhands/completion","height":123,"time":1234567890},{"kind":"approved","workflowId":1,"actor":"g1w4ek2u33ta047h6lta047h6lta047h6ldvdwpn","realm":"gno.land/r/manyhands/verification","height":123,"time":1234567890},{"kind":"created","workflowId":1,"actor":"g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5","realm":"gno.land/r/manyhands/registry","height":123,"time":1234567890}]
// {"total":1,"awaitingVerification":0,"approved":0,"rejected":0,"completed":1,"reclaimed":0,"events":3,"escrowed":0,"holdings":0,"paidOut":5000000,"refunded":0}
