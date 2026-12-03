// Proves the core mechanism: realm A (registry) creates a workflow, realm B
// (verification) approves it through a cross-realm call, realm C (completion)
// completes it through another cross-realm call, and each realm keeps its own
// state.

// PKGPATH: gno.land/r/manyhands/scenarios
package scenarios

import (
	"testing"

	"gno.land/r/manyhands/completion"
	"gno.land/r/manyhands/registry"
	"gno.land/r/manyhands/verification"
)

const (
	alice address = "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5" // creator
	bob   address = "g1w4ek2u33ta047h6lta047h6lta047h6ldvdwpn" // verifier
)

func main(cur realm) {
	// 1. Alice creates a workflow in realm A and assigns Bob as verifier.
	testing.SetRealm(testing.NewUserRealm(alice))
	id := registry.Create(cross(cur), "Ship release 1.0", "Final QA sign-off", bob)
	println("A created:", id, registry.StatusOf(id), registry.CreatorOf(id) == alice, registry.VerifierOf(id) == bob)
	println("B has decision:", verification.HasDecision(id), "| C completed:", completion.IsCompleted(id))

	// 2. Bob approves through realm B, which reports to realm A.
	testing.SetRealm(testing.NewUserRealm(bob))
	verification.Approve(cross(cur), id, "looks good")
	println("B approved:", verification.IsApproved(id), "| A status:", registry.StatusOf(id))
	println(verification.DecisionJSON(id))

	// 3. Alice completes through realm C, which reports to realm A.
	testing.SetRealm(testing.NewUserRealm(alice))
	completion.Complete(cross(cur), id)
	println("C completed:", completion.IsCompleted(id), "| A status:", registry.StatusOf(id))
	println(completion.CompletionJSON(id))

	// The registry's activity log names the realm that made each change.
	println(registry.EventsJSON(id, 0, 10))
	println(registry.StatsJSON())
}

// Output:
// A created: 1 awaiting_verification true true
// B has decision: false | C completed: false
// B approved: true | A status: approved
// {"workflowId":1,"approved":true,"verifier":"g1w4ek2u33ta047h6lta047h6lta047h6ldvdwpn","note":"looks good","height":123,"time":1234567890}
// C completed: true | A status: completed
// {"workflowId":1,"completedBy":"g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5","height":123,"time":1234567890}
// [{"kind":"completed","workflowId":1,"actor":"g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5","realm":"gno.land/r/manyhands/completion","height":123,"time":1234567890},{"kind":"approved","workflowId":1,"actor":"g1w4ek2u33ta047h6lta047h6lta047h6ldvdwpn","realm":"gno.land/r/manyhands/verification","height":123,"time":1234567890},{"kind":"created","workflowId":1,"actor":"g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5","realm":"gno.land/r/manyhands/registry","height":123,"time":1234567890}]
// {"total":1,"awaitingVerification":0,"approved":0,"rejected":0,"completed":1,"events":3}
